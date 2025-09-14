import twilio, { Twilio } from "twilio";
import express from "express";
import axios from "axios";
import AccessToken from "twilio/lib/jwt/AccessToken";
import { CustomRequest } from "@/server/routes/api";
import { CallPage } from "twilio/lib/rest/api/v2010/account/call";
import { ICall, IFullCall } from "@/shared/types";
import * as Data from "../data";

const router = express.Router();

let TWError: string | null = null;

router.get("/status", (req: CustomRequest, res) => {
    if (req.user?.isAdmin) {
        if (TWError) {
            res.json({ status: "error", message: TWError });
        } else {
            res.json({ status: "ok" });
        }
    } else {
        res.status(403).send("Access denied");
    }
});

export async function LoadTwilio() {
    let phoneNumbers: string[] = [];
    let loggedIn = false;

    const accountSid = Data.data.accountSID;
    const accountToken = Data.data.accountToken;
    let APISid = Data.data.APISID;
    let APIToken = Data.data.APIToken;
    let AppSid = Data.data.appSID;

    if (!accountSid || !accountToken) {
        console.warn("Twilio account not configured");
        TWError = "Twilio account not configured";
    } else {
        console.log("accountSid", accountSid);
        let client: Twilio | null = null;

        try {
            client = twilio(accountSid, accountToken);
            phoneNumbers = (await client.incomingPhoneNumbers.list()).map((ipn) => ipn.phoneNumber);
            loggedIn = true;
        } catch (err: any) {
            console.error("Twilio login failed", err);
            TWError = err.message;
        }

        if (loggedIn && client) {
            console.log("Twilio login successful");

            if (!APISid || !APIToken) {
                console.warn("Twilio API not configured creating one...");
                const newApiKey = await client.iam.v1.newApiKey.create({
                    accountSid: accountSid,
                    friendlyName: "WebCallerAgent",
                });
                Data.data.APISID = APISid = newApiKey.sid;
                Data.data.APIToken = APIToken = newApiKey.secret;
                Data.save();
                console.info("Twilio API created");
            }

            if (!AppSid && Data.data.voiceURL) {
                console.warn("Twilio App not configured creating one...");
                const newApp = await client.applications.create({
                    friendlyName: "WebCallerAgent",
                    voiceMethod: "GET",
                    voiceUrl: Data.data.voiceURL,
                });
                Data.data.appSID = AppSid = newApp.sid;
                Data.save();
                console.info("Twilio App created");
            }

            if (!APISid || !APIToken || !AppSid || !client) {
                console.error("Twilio account not configured");
                TWError = "Twilio account not configured";
            } else {
                TWError = null;

                /////////////////////////// ROUTES ///////////////////////////

                router.get("/token", (req: CustomRequest, res) => {
                    if (!req.user) {
                        res.status(403).send("User required");
                    } else {
                        const TWToken = new twilio.jwt.AccessToken(accountSid, APISid, APIToken, { identity: req.user.username, ttl: 60 });
                        TWToken.addGrant(
                            new AccessToken.VoiceGrant({
                                outgoingApplicationSid: AppSid,
                                incomingAllow: false,
                            })
                        );
                        res.send(TWToken.toJwt());
                    }
                });

                router.get("/balance", (req: CustomRequest, res) => {
                    if (req.user?.isAdmin) {
                        client.balance.fetch((error, item) => {
                            if (error) {
                                res.status(500).send(error.message);
                            } else if (!item) {
                                res.send("0");
                            } else {
                                res.send(item.balance);
                            }
                        });
                    } else {
                        res.status(403).send("Access denied");
                    }
                });

                router.get("/numbers", (req: CustomRequest, res) => {
                    if (req.user?.isAdmin) {
                        res.json(phoneNumbers);
                    } else {
                        res.status(403).send("Access denied");
                    }
                });

                router.get("/calls", async (req: CustomRequest, res) => {
                    function getDummyCallData() {
                        const data: ICall[] = [];
                        for (let i = 0; i < 250; i++) {
                            data.push({
                                duration: Math.floor(Math.random() * 100),
                                date: new Date(Date.now() - Math.floor(Math.random() * 1000 * 60 * 60 * 24 * 30)),
                                from: Data.data.users[Math.floor(Math.random() * Data.data.users.length)]?.username,
                                to: "+10000" + Math.floor(Math.random() * 1000),
                            });
                        }
                        res.json(data);
                    }

                    async function getAllCalls() {
                        try {
                            const data: ICall[] = [];
                            let page = await client.calls.page({ pageSize: 1000, status: "completed", startTimeAfter: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30) });
                            const calls = [...page.instances];
                            // load all pages
                            while (page.nextPageUrl) {
                                page = (await page.nextPage()) as CallPage;
                                calls.push(...page.instances);
                            }

                            for (const call of calls) {
                                if (call.parentCallSid) continue;
                                if (call.duration === "0") continue;
                                const children = calls.filter((c) => c.parentCallSid === call.sid);
                                if (!children.length) continue;
                                if (!children.filter((c) => c.to).length) continue;

                                data.push({
                                    duration: Number(call.duration),
                                    date: call.dateCreated,
                                    from: call.from.split(":")[1],
                                    to: children.map((c) => c.to).join(","),
                                });
                            }

                            res.json(data);
                        } catch (e: any) {
                            res.status(500).send(e.message);
                        }
                    }

                    async function getCalls(user?: string) {
                        try {
                            const data: IFullCall[] = [];
                            const calls = await client.calls.list({ pageSize: 100 });
                            const allRecordings = await client.recordings.list({ pageSize: 100 });
                            for (const call of calls) {
                                if (call.parentCallSid || call.duration === "0" || !call.from.includes(":")) continue;
                                let from = call.from.split(":")[1];
                                if (user && from !== user) continue;
                                if (user && call.dateCreated < new Date(Date.now() - 1000 * 60 * 60 * 24)) continue;

                                const recordings = allRecordings.filter((r) => r.callSid === call.sid);
                                const children = calls.filter((c) => c.parentCallSid === call.sid);
                                let cost = Number(call.price) + recordings.map((r) => Number(r.price)).reduce((a, b) => a + b, 0) + children.map((c) => Number(c.price)).reduce((a, b) => a + b, 0);

                                data.push({
                                    sid: call.sid,
                                    recordings: recordings.map((r) => r.sid).join(","),
                                    duration: Number(call.duration),
                                    date: call.dateCreated,
                                    from: from,
                                    to: children.map((c) => c.to).join(","),
                                    cost: String((cost * -1).toFixed(4)) + (call.priceUnit === "USD" ? "$" : " " + call.priceUnit),
                                });
                            }

                            res.json(data);
                        } catch (e: any) {
                            res.status(500).send(e.message);
                        }
                    }

                    let from = req.headers.from as string;
                    if (req.user?.isAdmin || from === req.user?.username) {
                        if (from) {
                            await getCalls(from);
                        } else if (req.headers.dummy === "true") {
                            getDummyCallData();
                        } else if (req.headers.all === "true") {
                            await getAllCalls();
                        } else {
                            await getCalls();
                        }
                    } else {
                        res.status(403).send("Access denied");
                    }
                });

                router.get("/recording", async (req: CustomRequest, res) => {
                    if (req.user?.isAdmin) {
                        try {
                            if (!req.headers.sid) {
                                res.status(400).send("sid required");
                                return;
                            }
                            const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Recordings/${req.headers.sid}.mp3`;
                            const ires = await axios.get(url, { auth: { username: accountSid, password: accountToken }, responseType: "stream" });
                            res.setHeader("Content-Type", ires.headers["content-type"]);
                            ires.data.pipe(res);
                        } catch (e: any) {
                            res.status(500).send(e.message);
                        }
                    } else {
                        res.status(403).send("Access denied");
                    }
                });
            }
        }
    }
}

LoadTwilio();

export default router;
