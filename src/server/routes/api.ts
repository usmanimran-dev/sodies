import express, { Request, Response, NextFunction } from 'express';
import jwt from "jsonwebtoken";
import * as Data from "../data";
import twilioRouter, {LoadTwilio} from "./twilio";
import { IUser } from "@/shared/types";
import axios from "axios";

export interface CustomRequest extends Request {
    user?: IUser;
}

const router = express.Router();
const authenticateToken = (req: CustomRequest, res: Response, next: NextFunction) => {
    const token = req.headers["authorization"]?.split(" ")[1] as string; // Bearer <token>
    if (process.env.NODE_ENV !== "production" && token === "admin") {
        req.user = Data.data.users.find((u) => u.isAdmin);
        next();
        return;
    }
    if (!token) {
        res.status(401).send("Token required");
    } else {
        jwt.verify(token, Data.SECRET_KEY, (err: any, token_user: any) => {
            if (err) {
                res.status(403).send("Invalid or expired token");
            } else {
                const user = Data.data.users.find((u) => u.username === token_user.username);
                if (!user) {
                    res.status(403).send("Invalid token");
                } else {
                    req.user = user;
                    next();
                }
            }
        });
    }
}

router.use(express.json());

router.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

router.get("/background", async (_req, res) => {
    if (!Data.data.backgroundPhotoURL) {
        res.send("");
        return;
    }

    const ires = await axios.get(Data.data.backgroundPhotoURL, { responseType: "stream" });
    res.setHeader("Content-Type", ires.headers["content-type"]);
    ires.data.pipe(res);
});

router.get("/callConnectedDuration", (_req, res) => {
    res.send(Data.data.callConnectedDuration);
});

router.get("/twiml", (req, res) => {
    res.send("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n" +
        "<Response>\n" +
        "  <Dial callerId=\"" + req.query.From + "\" record=\"record-from-answer\">\n" +
        "    <Number>" + req.query.To + "</Number>\n" +
        "  </Dial>\n" +
        "</Response>");
});

router.post("/user/login", (req, res) => {
    const { username, password } = req.body;
    if (Data.data.users.length === 0) {
        console.log("Adding first user");
        Data.addUser({ username, password, isAdmin: true } as IUser);
    }

    const user = Data.data.users.find((u) => u.username === username && u.password === password);
    if (user) {
        const token = jwt.sign({ username }, Data.SECRET_KEY, { expiresIn: "24h" });
        res.json({ token });
        return;
    }

    res.status(401).send("Invalid credentials");
});

/////////// PROTECTED ///////////
router.use(authenticateToken);

router.get("/settings", (req: CustomRequest, res) => {
    if (req.user?.isAdmin) {
        const data: any = { ...Data.data };
        delete data.users;
        res.json(data);
    } else {
        res.status(403).send("Access denied");
    }
});

router.post("/settings", (req: CustomRequest, res) => {
    if (req.user?.isAdmin) {
        delete req.body.users;
        Data.writeOver(req.body);
        res.status(200).send("Ok");
        console.log('Reloading twilio...');
        LoadTwilio();
    } else {
        res.status(403).send("Access denied");
    }
});

router.get("/user", (req: CustomRequest, res) => {
    res.json(Data.data.users.find((u) => u.username === req.user?.username));
});

router.post("/user", (req: CustomRequest, res) => {
    if (req.user?.isAdmin) {
        res.json(Data.addUser(req.body));
    } else {
        res.status(403).send("Access denied");
    }
});

router.delete("/user/:id", (req: CustomRequest, res) => {
    if (req.user?.isAdmin) {
        Data.removeUser(Number(req.params.id));
        res.status(200).send("Ok");
    } else {
        res.status(403).send("Access denied");
    }
});

router.get("/users", (req: CustomRequest, res) => {
    if (req.user?.isAdmin) {
        res.json(Data.data.users);
    } else {
        res.status(403).send("Access denied");
    }
});

router.use("/twilio", twilioRouter);

export default router;
