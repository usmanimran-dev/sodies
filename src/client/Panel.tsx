import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import * as Icon from "react-bootstrap-icons";
import { type Dtmf, PhoneTonePlayer } from "play-dtmf";
import { type Call, Device } from "@twilio/voice-sdk";
import type { ICall, IUser } from "@/shared/types";
import { type TwilioError } from "@twilio/voice-sdk/es5/twilio/errors";
import "./Panel.css";
import { format } from "date-fns";

function Panel() {
    const navigate = useNavigate();
    const [user, setUser] = useState<IUser | null>(null);
    const [isOnCall, setOnCallState] = useState(false);
    const [status, setStatus] = useState("Idle");
    const [phoneNumber, setPhoneNumber] = useState("+");
    const [TWToken, setTWToken] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [device, setDevice] = useState<Device | null>(null);
    const [call, setCall] = useState<Call | null>(null);
    const [calls, setCalls] = useState<ICall[]>([]);
    const [aiResponse] = useState("Awaiting AI response...");
    const [transcript] = useState<string[]>(["Transcript will appear here after the call."]);

    const token = localStorage.getItem("token") as string | null;
    if (!token) {
        setError("No token found");
    }

    const getUser = async () => {
        axios
            .get("/api/user", { headers: { authorization: "Bearer " + token } })
            .then((res) => setUser(res.data as IUser))
            .catch((err) => {
                if (err.response) {
                    if (err.response.status === 403) {
                        logout();
                    } else {
                        setError(`Failed to get user (${err.response.status}): ${err.response.data}`);
                    }
                } else {
                    setError(`Failed to get user: ${err}`);
                }
            });
    };

    const getCalls = async () => {
        axios
            .get("/api/twilio/calls", { headers: { authorization: "Bearer " + token, from: user.username } })
            .then((res) => {
                setCalls(res.data);
            })
            .catch((err) => {
                setError(`Failed to get calls: ${err}`);
            });
    };

    const endCall = (reason: string) => {
        call?.disconnect();
        setCall(null);
        setStatus(reason);
        setOnCallState(false);
        getCalls();
    };

    const logout = () => {
        endCall("Logged out");
        device?.destroy();
        setDevice(null);
        localStorage.removeItem("token");
        navigate(0);
    };

    const requestMicrophonePermission = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach((track) => track.stop()); // Stop the stream immediately as Twilio will handle it
            return true;
        } catch {
            setError("Microphone permission denied. Please enable microphone access.");
            return false;
        }
    };

    const getNewTWToken = async () => {
        const token = localStorage.getItem("token") as string | null;
        if (!token) {
            setError("No token found");
            return;
        }
        axios
            .get("/api/twilio/token", { headers: { authorization: "Bearer " + token } })
            .then((res) => setTWToken(res.data))
            .catch((err) => {
                if (err.response) {
                    if (err.response.status === 404) {
                        if (user && user.isAdmin) {
                            navigate("/admin");
                        } else {
                            setError("Twilio not configured, contact your administrator");
                        }
                    }
                    if (err.response.status === 403) {
                        logout();
                    } else {
                        setError(`Failed to get Twilio token (${err.response.status}): ${err.response.data}`);
                    }
                } else {
                    setError(`Failed to get Twilio token: ${err}`);
                }
            });
    };

    useEffect(() => {
        const initDevice = async () => {
            if (!(await requestMicrophonePermission()) || !TWToken) return;

            const newDevice = new Device(TWToken, {
                appName: "WebCallerAgent",
                maxAverageBitrate: 16000,
                codecPreferences: ["opus", "pcmu"] as Call.Codec[],
            });

            newDevice.on("error", (error: TwilioError) => {
                if (error.code === 20104 || error.code === 20101) {
                    // Token expired
                    getNewTWToken();
                    return;
                }
                device?.destroy();
                setError(`Device error: ${error.message}`);
            });

            newDevice.on("tokenWillExpire", () => {
                getNewTWToken();
            });

            setDevice(newDevice);
        };

        if (user) {
            if (!TWToken) {
                getNewTWToken();
            } else if (device) {
                console.info("Updating device token");
                device.updateToken(TWToken);
            } else {
                initDevice();
                getCalls();
            }
        } else {
            getUser();
        }
    }, [TWToken, user]);

    if (error) {
        return (
            <div className="panel-w text-danger" style={{ whiteSpace: "pre-line" }}>
                <Icon.ExclamationTriangle className="me-3" size={40} />
                <span>{error.toString()}</span>
            </div>
        );
    }

    if (!user || !TWToken) {
        return (
            <div className="panel-w">
                <span>Logging in..{!TWToken && "."}</span>
            </div>
        );
    }

    const makeCall = async () => {
        if (!device) {
            setError("Device not initialized");
            return;
        }

        const newCall = await device.connect({
            params: {
                From: user.phone,
                To: phoneNumber,
            },
        });

        if (!newCall) return;

        setCall(newCall);
        setStatus("Calling...");
        setOnCallState(true);

        newCall.on("error", (error: TwilioError) => {
            endCall("Call error");
            setError(`Call error: ${error.message}`);
        });

        newCall.on("cancel", () => {
            endCall("Canceled");
        });

        newCall.on("disconnect", () => {
            endCall("Disconnected");
        });

        newCall.on("reject", () => {
            endCall("Rejected");
        });

        newCall.on("ringing", () => {
            setStatus("Ringing...");
        });

        newCall.on("accept", () => {
            setStatus("Connected");
        });
    };

    const onClickCall = () => {
        if (isOnCall) {
            endCall("Hangup");
        } else {
            makeCall();
        }
    };

    if (!user.phone) {
        setError("Phone number not set");
    }

    return (
        <>
            <div className="panel-w row w-40">
                <DialPad phoneNumber={phoneNumber} setPhoneNumber={setPhoneNumber} onClickCall={onClickCall} isOnCall={isOnCall} />
                <div className="col-8 right-side d-flex flex-column">
                    <div className="justify-content-between mt-1">
                        <Icon.Person />
                        <span>{user.username}</span>
                        <Icon.BoxArrowRight className="ms-auto" cursor="pointer" onClick={logout} />
                    </div>
                    <div>
                        <Icon.Telephone />
                        <span>{user.phone}</span>
                    </div>
                    <div>
                        <Icon.InfoCircle />
                        <span>{status}</span>
                    </div>
                </div>
            </div>

            <div className="panel-r" style={{ position: "absolute", top: "20%", left: "75%", width: "400px", height: "600px" }}>
                <div className="table-responsive" style={{ maxHeight: "45%" }}>
                    <table className="table table-hover">
                        <thead className="table-dark">
                            <tr>
                                <th></th>
                                <th>Time</th>
                                <th>To</th>
                                <th>Duration</th>
                            </tr>
                        </thead>
                        <tbody>
                            {calls.map((call) => (
                                <tr key={calls.indexOf(call)}>
                                    <td>
                                        <Icon.TelephoneForward />
                                    </td>
                                    <td>{format(call.date, "HH:mm")}</td>
                                    <td>{call.to}</td>
                                    <td>{`${Math.floor(call.duration / 60)}m ${call.duration % 60}s`}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="mt-3">
                    <div className="bg-dark text-light p-2 rounded">
                        <strong>AI Response</strong>
                        <p className="mb-0 mt-1 text-secondary">{aiResponse}</p>
                    </div>
                    <div className="bg-dark text-light p-2 rounded mt-2" style={{ maxHeight: "180px", overflowY: "auto" }}>
                        <strong>Transcript</strong>
                        <ul className="mt-2 mb-0 text-secondary">
                            {transcript.map((line, index) => (
                                <li key={`${line}-${index}`}>{line}</li>
                            ))}
                        </ul>
                    </div>
                </div>
            </div>
        </>
    );
}

function DialPad({ phoneNumber, setPhoneNumber, isOnCall, onClickCall }: { phoneNumber: string; setPhoneNumber: (s: string) => void; isOnCall: boolean; onClickCall: () => void }) {
    const numberFieldRef = useRef<HTMLInputElement>(null);
    const dtmf = new PhoneTonePlayer(new AudioContext());
    const phoneRegex = new RegExp(/^\+?[0-9]*$/);

    useEffect(() => {
        const tel = new URLSearchParams(window.location.search).get("tel") as string;
        checkAndSetPhoneNumber(tel);
    }, []);

    const handleDigitClick = (digit: string) => {
        if (isOnCall) {
            return;
        }

        dtmf.playDtmf(digit as Dtmf).stop(0.1);
        checkAndSetPhoneNumber(phoneNumber + digit);
    };

    const checkAndSetPhoneNumber = (s: string) => {
        if (numberFieldRef.current) {
            const inputLength = numberFieldRef.current.value.length;
            numberFieldRef.current.setSelectionRange(inputLength, inputLength);
        }

        if (!phoneRegex.test(s) || isOnCall) {
            return;
        }

        if (s.includes("+")) {
            setPhoneNumber(s);
        } else {
            setPhoneNumber("+" + s);
        }
    };

    return (
        <div className="dial-pad col-4">
            <input type="tel" value={phoneNumber} onChange={(e) => checkAndSetPhoneNumber(e.target.value)} onClick={() => numberFieldRef.current && checkAndSetPhoneNumber(numberFieldRef.current.value)} ref={numberFieldRef} />
            <div className="buttons">
                <button onClick={() => handleDigitClick("1")}>1</button>
                <button onClick={() => handleDigitClick("2")}>2</button>
                <button onClick={() => handleDigitClick("3")}>3</button>

                <button onClick={() => handleDigitClick("4")}>4</button>
                <button onClick={() => handleDigitClick("5")}>5</button>
                <button onClick={() => handleDigitClick("6")}>6</button>

                <button onClick={() => handleDigitClick("7")}>7</button>
                <button onClick={() => handleDigitClick("8")}>8</button>
                <button onClick={() => handleDigitClick("9")}>9</button>

                <button onClick={() => handleDigitClick("*")}>*</button>
                <button onClick={() => handleDigitClick("0")}>0</button>
                <button onClick={() => handleDigitClick("#")}>#</button>

                <button
                    className="delete"
                    onClick={() => {
                        checkAndSetPhoneNumber("");
                    }}
                >
                    <Icon.Trash />
                </button>
                <button
                    className="delete"
                    onClick={() => {
                        checkAndSetPhoneNumber(phoneNumber.slice(0, -1));
                    }}
                >
                    <Icon.ArrowLeft />
                </button>
                <button className={isOnCall ? "delete" : "call"} onClick={onClickCall}>
                    {isOnCall ? <Icon.TelephoneX /> : <Icon.TelephoneOutbound />}
                </button>
            </div>
        </div>
    );
}

export default Panel;
