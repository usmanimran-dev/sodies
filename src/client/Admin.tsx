import React, { type FormEvent, useEffect, useRef, useState } from "react";
import axios from "axios";
import { format } from "date-fns";
import * as Icon from "react-bootstrap-icons";
import type { ICall, IFullCall, IUser } from "@/shared/types.ts";
import { BarElement, CategoryScale, Chart as ChartJS, type ChartDataset, type ChartOptions, Filler, Legend, LinearScale, LineElement, PointElement, Title, Tooltip } from "chart.js";
import { Bar, Line } from "react-chartjs-2";
import "./Admin.css";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

export function formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;

    const minutesPart = minutes > 0 ? `${minutes}m ` : "";
    const secondsPart = `${remainingSeconds}s`;

    return `${minutesPart}${secondsPart}`.trim();
}

function RecordingAudioPlayer({ sid, token, setError }: { sid: string; token: string; setError: (error: string) => void }) {
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const [audioUrl, setAudioUrl] = useState<string | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const [loadingState, setLoadingState] = useState(true);
    const [progress, setProgress] = useState(0);

    const handlePlay = async () => {
        if (!audioUrl) {
            setLoadingState(true);
            try {
                const response = await axios.get("/api/twilio/recording", {
                    responseType: "blob",
                    headers: {
                        authorization: "Bearer " + token,
                        sid: sid,
                    },
                });
                setAudioUrl(URL.createObjectURL(response.data));
                setLoadingState(false);
            } catch (error) {
                setError("Error fetching audio: " + error);
                return;
            }
        }

        if (audioRef.current) {
            if (isPlaying) {
                audioRef.current.pause();
            } else {
                audioRef.current.play();
            }
            setIsPlaying(!isPlaying);
        }
    };

    const handleAudioEnd = () => {
        setIsPlaying(false);
        setProgress(0);
    };

    const updateProgress = () => {
        if (audioRef.current) {
            setProgress((audioRef.current.currentTime / audioRef.current.duration) * 100);
        }
    };

    useEffect(() => {
        if (isPlaying) {
            const interval = setInterval(updateProgress, 100);

            return () => {
                clearInterval(interval);
            };
        }
    }, [isPlaying]);

    return (
        <div>
            {audioUrl && <audio ref={audioRef} src={audioUrl} onEnded={handleAudioEnd} />}
            <button
                onClick={handlePlay}
                className="btn"
                style={{
                    width: `100%`,
                    background: isPlaying ? `linear-gradient(to right, green ${progress}%, transparent ${progress}%)` : "transparent",
                    transition: "background 0.1s ease-out",
                    borderColor: isPlaying ? "green" : "gray",
                    borderStyle: "line 1px",
                    textAlign: "center",
                    color: "white",
                    padding: "0px",
                    cursor: "pointer",
                    lineHeight: "100%",
                    borderRadius: "0px",
                }}
            >
                {isPlaying ? <Icon.PauseFill /> : loadingState ? <Icon.Download /> : <Icon.PlayFill />}
            </button>
        </div>
    );
}

function SettingsModal({ token, logout, setError, onClose, TWStatus }: { token: string; logout: () => void; setError: (error: string) => void; onClose: (saved: boolean) => void; TWStatus: string | null }) {
    const [formData, setFormData] = React.useState({
        accountSID: "",
        accountToken: "",
        APISID: "",
        APIToken: "",
        appSID: "",
        voiceURL: "",
        callConnectedDuration: 25,
        backgroundPhotoURL: "",
    });

    const getSettings = async () => {
        axios
            .get("/api/settings", { headers: { authorization: "Bearer " + token } })
            .then((res) => setFormData(res.data))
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

    const saveSettings = async (e: FormEvent) => {
        e.preventDefault();
        axios
            .post("/api/settings", formData, { headers: { authorization: "Bearer " + token } })
            .then((_res) => {
                onClose(true);
            })
            .catch((err) => {
                if (err.response) {
                    if (err.response.status === 403) {
                        logout();
                    } else {
                        setError(`Failed to save settings (${err.response.status}): ${err.response.data}`);
                    }
                } else {
                    setError(`Failed to save settings: ${err}`);
                }
            });
    };

    React.useEffect(() => {
        getSettings();
    }, []);

    return (
        <div className="modal d-block modal-blur modal-admin show" tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered">
                <div className="modal-content">
                    <div className="modal-header border-bottom border-secondary">
                        <h5 className="modal-title text-white">Settings</h5>
                        {!TWStatus && <button type="button" className="btn-close btn-close-white" onClick={() => onClose(false)}></button>}
                    </div>

                    <div className="modal-body">
                        {TWStatus && (
                            <div className="justify-content-center align-content-around mt-1 admin-box text-danger">
                                <Icon.ExclamationTriangle size="40px" title={TWStatus} className="m-1" />
                                <span>Twilio Error: {TWStatus}</span>
                            </div>
                        )}

                        <form onSubmit={saveSettings}>
                            <label className="form-label text-white">Twilio Settings</label>
                            <div className="mb-3 border m-1 cat">
                                <div className="form-floating">
                                    <input type="text" className="form-control m-1" required value={formData.accountSID} onChange={(e) => setFormData({ ...formData, accountSID: e.target.value })} placeholder="Account SID" />
                                    <label>Account SID</label>
                                </div>
                                <div className="form-floating">
                                    <input type="password" className="form-control m-1" required value={formData.accountToken} onChange={(e) => setFormData({ ...formData, accountToken: e.target.value })} placeholder="Account Auth Token" />
                                    <label>Account Auth Token</label>
                                </div>
                                <p className="text-secondary ps-3 m-0">Do not touch the bellow if you are unsure</p>
                                <input type="text" className="form-control m-1" value={formData.APISID} onChange={(e) => setFormData({ ...formData, APISID: e.target.value })} placeholder="API SID" />
                                <input type="text" className="form-control m-1" value={formData.APIToken} onChange={(e) => setFormData({ ...formData, APIToken: e.target.value })} placeholder="API Auth Token" />
                                <input type="text" className="form-control m-1" value={formData.appSID} onChange={(e) => setFormData({ ...formData, appSID: e.target.value })} placeholder="Application SID" />
                                <input type="url" className="form-control m-1" value={formData.voiceURL} onChange={(e) => setFormData({ ...formData, voiceURL: e.target.value })} placeholder="Voice URL" />
                            </div>

                            <label className="form-label text-white">Other Settings</label>
                            <div className="mb-3 border m-1 cat">
                                <p className="text-secondary ps-3 m-0 mt-1">Seconds needed to a call marked as "connected"</p>
                                <input
                                    type="number"
                                    className="form-control m-1"
                                    value={formData.callConnectedDuration}
                                    onChange={(e) => setFormData({ ...formData, callConnectedDuration: e.target.value as unknown as number })}
                                    placeholder="Call Connected Duration"
                                />
                                <p className="text-secondary ps-3 m-0 mt-1">Background photo URL</p>
                                <input type="url" className="form-control m-1" value={formData.backgroundPhotoURL} onChange={(e) => setFormData({ ...formData, backgroundPhotoURL: e.target.value })} placeholder="Background Photo URL" />
                            </div>

                            <div className="modal-footer border-top border-secondary px-0 pb-0">
                                <button type="submit" className="btn btn-primary">
                                    Save
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}

function UsersModal({ token, logout, setError, onClose }: { token: string; logout: () => void; setError: (error: string) => void; onClose: () => void }) {
    const [availablePhoneNumbers, setAvailablePhoneNumbers] = useState<string[]>([]);
    const [users, setUsers] = useState<IUser[]>([]);
    const [newUser, setNewUser] = useState<Omit<IUser, "id">>({
        username: "",
        password: "",
        phone: "Please select",
        isAdmin: false,
    });

    const getUsers = async () => {
        axios
            .get("/api/users", { headers: { authorization: "Bearer " + token } })
            .then((res) => setUsers(res.data))
            .catch((err) => {
                if (err.response) {
                    if (err.response.status === 403) {
                        logout();
                    } else {
                        setError(`Failed to get users (${err.response.status}): ${err.response.data}`);
                    }
                } else {
                    setError(`Failed to get users: ${err}`);
                }
            });
    };

    const addUser = async () => {
        if (!newUser.username || !newUser.password || !newUser.phone) {
            alert("Please fill in all fields");
            return;
        }

        const phoneRegex = new RegExp(/^\+?[0-9]*$/);
        if (!phoneRegex.test(newUser.phone)) {
            if (newUser.phone === "Please select") {
                alert("Please select a phone number");
                return;
            }
            alert("Invalid phone number");
            return;
        }

        // check if username is taken
        if (users.find((u) => u.username === newUser.username)) {
            alert("Username already taken");
            return;
        }

        setNewUser({ username: "", password: "", phone: availablePhoneNumbers[0], isAdmin: false });

        axios
            .post("/api/user", newUser, { headers: { authorization: "Bearer " + token } })
            .then((res) => {
                setUsers([...users, res.data]);
            })
            .catch((err) => {
                if (err.response) {
                    if (err.response.status === 403) {
                        logout();
                    } else {
                        setError(`Failed to add user (${err.response.status}): ${err.response.data}`);
                    }
                } else {
                    setError(`Failed to add user: ${err}`);
                }
            });
    };

    const removeUser = async (id: number) => {
        if (users.length === 1) {
            alert("Can't remove the last user");
            return;
        }

        // can't remove last admin user
        if (users.filter((u) => u.isAdmin).length === 1 && users.find((u) => u.id === id)?.isAdmin) {
            alert("Can't remove the last admin user");
            return;
        }

        axios
            .delete("/api/user/" + id, { headers: { authorization: "Bearer " + token } })
            .then((_res) => {
                setUsers(users.filter((user) => user.id !== id));
            })
            .catch((err) => {
                if (err.response) {
                    if (err.response.status === 403) {
                        logout();
                    } else {
                        setError(`Failed to remove user (${err.response.status}): ${err.response.data}`);
                    }
                } else {
                    setError(`Failed to remove user: ${err}`);
                }
            });
    };

    const getNumbers = async () => {
        axios
            .get("/api/twilio/numbers", { headers: { authorization: "Bearer " + token } })
            .then((res) => setAvailablePhoneNumbers(["Please select", ...(res.data as string[])]))
            .catch((err) => {
                setError(`Failed to get numbers: ${err}`);
            });
    };

    useEffect(() => {
        getUsers();
        getNumbers();
    }, []);

    return (
        <div className="modal d-block modal-blur modal-admin show" tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered" style={{ minWidth: "800px" }}>
                <div className="modal-content">
                    <div className="modal-header border-bottom border-secondary">
                        <h5 className="text-light mb-0 d-flex justify-content-between align-items-center">
                            <Icon.People className="me-2" />
                            User Management
                        </h5>
                        <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                    </div>

                    <div className="modal-body">
                        <div className="table-responsive" style={{ maxHeight: "50vh" }}>
                            <table className="table table-hover">
                                <thead className="table-dark">
                                    <tr>
                                        <th>ID</th>
                                        <th>Username</th>
                                        <th>Password</th>
                                        <th>Phone</th>
                                        <th>Admin</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {users.map((user) => (
                                        <tr key={user.id}>
                                            <td>{user.id}</td>
                                            <td>{user.username}</td>
                                            <td>{user.password}</td>
                                            <td>{user.phone}</td>
                                            <td>{user.isAdmin ? <Icon.CheckCircleFill className="text-success" /> : <Icon.XCircleFill className="text-danger" />}</td>
                                            <td>
                                                <button className="btn btn-sm btn-danger text-danger" style={{ lineHeight: "100%" }} onClick={() => removeUser(user.id)}>
                                                    <Icon.Trash />
                                                </button>
                                            </td>
                                        </tr>
                                    ))}

                                    <tr>
                                        <td></td>
                                        <td>
                                            <input type="text" className="form-control form-control-sm" placeholder="Username" value={newUser.username} onChange={(e) => setNewUser({ ...newUser, username: e.target.value })} />
                                        </td>
                                        <td>
                                            <input type="text" className="form-control form-control-sm" placeholder="Password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
                                        </td>
                                        <td>
                                            <select className="form-select form-select-sm" value={newUser.phone} onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}>
                                                {availablePhoneNumbers.map((phone) => (
                                                    <option key={phone} value={phone}>
                                                        {phone}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                        <td>
                                            <div className="form-check">
                                                <input type="checkbox" className="form-check-input form-check" checked={newUser.isAdmin} onChange={(e) => setNewUser({ ...newUser, isAdmin: e.target.checked })} />
                                            </div>
                                        </td>
                                        <td>
                                            <button className="btn btn-sm btn-success py-1 my-1 text-success form-check" style={{ lineHeight: "100%" }} onClick={addUser}>
                                                <Icon.PlusCircle size="15px" />
                                            </button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function RecordingsModal({ token, setError, onClose }: { token: string; logout: () => void; setError: (error: string) => void; onClose: () => void }) {
    const [calls, setCalls] = useState<IFullCall[]>([]);
    const [loadingState, setLoadingState] = useState(true);

    const getCalls = async () => {
        axios
            .get("/api/twilio/calls", { headers: { authorization: "Bearer " + token } })
            .then((res) => {
                setLoadingState(false);
                setCalls(res.data);
            })
            .catch((err) => {
                setError(`Failed to get calls: ${err}`);
            });
    };

    const loadingPlaceholders = () => {
        const elements = [];
        for (let i = 1; i <= 20; i++) {
            elements.push(
                <tr>
                    <td colSpan={7}>Loading...</td>
                </tr>
            );
        }
        return elements;
    };

    useEffect(() => {
        getCalls();
    }, []);

    return (
        <div className="modal d-block modal-blur modal-admin show" tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered" style={{ minWidth: "800px" }}>
                <div className="modal-content">
                    <div className="modal-header border-bottom border-secondary">
                        <h5 className="text-light mb-0 d-flex justify-content-between align-items-center">
                            <Icon.Mic className="me-2" />
                            Call History
                        </h5>
                        <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                    </div>

                    <div className="modal-body">
                        <div className="table-responsive" style={{ maxHeight: "50vh" }}>
                            <table className="table table-hover">
                                <thead className="table-dark">
                                    <tr>
                                        <th></th>
                                        <th>Date Time</th>
                                        <th>From</th>
                                        <th>To</th>
                                        <th>Duration</th>
                                        <th>Cost</th>
                                        <th>Recordings</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {(!loadingState &&
                                        calls.map((call) => (
                                            <tr key={call.sid}>
                                                <td>
                                                    <Icon.TelephoneForward />
                                                </td>
                                                <td>{format(call.date, "yyyy-MM-dd HH:mm")}</td>
                                                <td>{call.from}</td>
                                                <td>{call.to}</td>
                                                <td>{formatDuration(call.duration)}</td>
                                                <td>{call.cost}</td>
                                                <td>
                                                    {call.recordings !== "" &&
                                                        call.recordings.split(",").map((s) => {
                                                            return <RecordingAudioPlayer key={s} sid={s} token={token} setError={setError} />;
                                                        })}
                                                </td>
                                            </tr>
                                        ))) ||
                                        loadingPlaceholders()}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatsModal({ token, setError, onClose }: { token: string; logout: () => void; setError: (error: string) => void; onClose: () => void }) {
    const [calls, setCalls] = useState<ICall[]>([]);
    const [loadingState, setLoadingState] = useState(true);
    const [activeTab, setActiveTab] = useState("overview");
    const [callConnectedDuration, setCallConnectedDuration] = useState(25);

    const getCalls = async () => {
        axios
            .get("/api/twilio/calls", { headers: { authorization: "Bearer " + token, dummy: false } })
            .then((res) => {
                setLoadingState(false);
                res.data.forEach((c: any) => {
                    c.from = !c.from || c.from === "" ? "Unknown" : c.from;
                    c.date = new Date(c.date);
                });
                setCalls(res.data);
            })
            .catch((err) => {
                setError(`Failed to get calls: ${err}`);
            });
    };

    const getCallConnectedDuration = async () => {
        axios
            .get("/api/callConnectedDuration")
            .then((res) => {
                setCallConnectedDuration(res.data);
            })
            .catch((e) => {
                console.error(e);
            });
    };

    useEffect(() => {
        getCalls();
        getCallConnectedDuration();
    }, []);

    const dateLabels = Array.from({ length: 30 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (30 - i));
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    });

    const onLegendClick = (_: any, legendItem: any, legend: any) => {
        const chart = legend.chart;
        const datasetIndex = legendItem.datasetIndex;
        const toUnHide = !chart.data.datasets[datasetIndex].hidden && chart.data.datasets.filter((d: any) => d.hidden).length > 0;
        chart.data.datasets.forEach((dataset: any, index: any) => {
            dataset.hidden = toUnHide ? false : index !== datasetIndex;
        });
        chart.update();
    };

    const getActiveTabTitle = () => {
        switch (activeTab) {
            case "duration":
                return "Call Duration - Last 30 Days";
            case "calls":
                return "Calls - Last 30 Days";
            case "conn_calls":
                return "Connected Calls - Last 30 Days";
            default:
                return "Overview - Last 30 Days";
        }
    };

    const chartOptions: ChartOptions = {
        responsive: true,
        interaction: {
            mode: "index" as const,
            intersect: false,
        },
        plugins: {
            legend: {
                position: "top" as const,
                labels: {
                    color: "#fff",
                    usePointStyle: true,
                    pointStyle: "circle",
                    padding: 20,
                    font: {
                        size: 14,
                    },
                },
                onClick: onLegendClick,
            },
            title: {
                display: true,
                text: getActiveTabTitle(),
                color: "#fff",
                font: {
                    size: 20,
                    weight: "bold",
                },
            },
            tooltip: {
                enabled: true,
                backgroundColor: "rgba(0, 0, 0, 0.8)",
                titleFont: {
                    size: 14,
                    weight: "bold",
                },
                bodyFont: {
                    size: 13,
                },
                padding: 12,
                cornerRadius: 8,
                displayColors: true,
                usePointStyle: true,
                callbacks: {
                    label: (context: any) => {
                        let label = context.dataset.label || "";
                        if (label) {
                            label += ": ";
                        }
                        if (context.parsed.y !== null) {
                            if (activeTab.endsWith("duration")) {
                                label += formatDuration(context.parsed.y);
                            } else {
                                label += new Intl.NumberFormat("en-US").format(context.parsed.y);
                                // label += " (Total: " + new Intl.NumberFormat("en-US").format(context.dataset.data.reduce((a: number, b: number) => a + b, 0)) + ")";
                            }
                        }
                        return label;
                    },
                },
            },
        },
        scales: {
            y: {
                min: 0,
                grid: {
                    color: "rgba(255, 255, 255, 0.1)",
                    drawOnChartArea: true,
                },
                ticks: {
                    color: "#fff",
                    padding: 10,
                    font: {
                        size: 12,
                    },
                },
            },
            x: {
                grid: {
                    color: "rgba(255, 255, 255, 0.1)",
                    drawOnChartArea: true,
                },
                ticks: {
                    color: "#fff",
                    padding: 10,
                    font: {
                        size: 12,
                    },
                },
            },
        },
    };

    const colors = ["rgb(54,140,140)", "rgb(255, 99, 132)", "rgb(255, 159, 64)", "rgb(255, 205, 86)", "rgb(54, 162, 235)", "rgb(153, 102, 255)", "rgb(201, 203, 207)", "rgb(255,0,0)", "rgb(0,189,255)", "rgb(0,51,255)"];
    const dsTemplate = {
        fill: true,
        tension: 0.5,
        pointRadius: 3,
        pointHoverRadius: 7,
        pointHoverBackgroundColor: "white",
        pointHoverBorderColor: "rgba(75, 192, 192, 1)",
        pointBorderWidth: 1,
    };

    const getLoadingDataSet = () => {
        const ds: ChartDataset<"line", number[]>[] = [];
        for (let i = 0; i < 10; i++) {
            ds.push({
                ...dsTemplate,
                label: "Loading...",
                data: Array.from({ length: 30 }, () => 0),
                borderColor: colors[i],
                backgroundColor: colors[i].replace(")", ", 0.2)").replace("rgb", "rgba"),
            });
        }
        return ds;
    };

    const getDataSet = () => {
        if (loadingState) return getLoadingDataSet();
        const uUsers = calls.map((c) => c.from).filter((v, i, a) => a.indexOf(v) === i);
        if (activeTab.endsWith("overview")) {
            const ds: ChartDataset<"bar", number[]>[] = [];
            ds.push({
                label: "Total Calls",
                data: uUsers.map((u) => calls.filter((c) => c.from === u).length),
                backgroundColor: colors[0],
            });
            ds.push({
                label: "Total Duration (Minutes)",
                data: uUsers.map((u) =>
                    Number(
                        (
                            calls
                                .filter((c) => c.from === u)
                                .map((c) => c.duration)
                                .reduce((a, b) => a + b, 0) / 60
                        ).toFixed(0)
                    )
                ),
                backgroundColor: colors[1],
            });
            ds.push({
                label: "Unique Numbers",
                data: uUsers.map(
                    (u) =>
                        calls
                            .filter((c) => c.from === u && c.to !== "")
                            .map((c) => c.to)
                            .filter((v, i, a) => a.indexOf(v) === i).length
                ),
                backgroundColor: colors[2],
            });
            ds.push({
                label: "Connected Calls",
                data: uUsers.map((u) => calls.filter((c) => c.from === u && c.duration > callConnectedDuration).length),
                backgroundColor: colors[3],
            });
            ds.push({
                label: "Avg. Duration (Seconds)",
                data: uUsers.map((u) => {
                    const durations = calls.filter((c) => c.from === u).map((c) => c.duration);
                    return Number(durations.length > 0 ? (durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(0) : 0);
                }),
                backgroundColor: colors[3],
            });
            return ds;
        } else {
            const ds: ChartDataset<"line", number[]>[] = [];
            for (const u of uUsers) {
                const c = colors[uUsers.indexOf(u) % colors.length];
                ds.push({
                    ...dsTemplate,
                    label: u,
                    data: Array.from({ length: 30 }, (_, k) => {
                        if (activeTab.endsWith("duration")) {
                            return calls
                                .filter((c) => {
                                    if (c.from === u) {
                                        if (c.date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) === dateLabels[k]) {
                                            return true;
                                        }
                                    }
                                })
                                .map((c) => c.duration)
                                .reduce((a, b) => a + b, 0);
                        } else if (activeTab.endsWith("calls")) {
                            return calls.filter((c) => {
                                if (c.from === u) {
                                    if (c.date.toLocaleDateString("en-US", { month: "short", day: "numeric" }) === dateLabels[k]) {
                                        if (activeTab === "conn_calls") {
                                            return c.duration > callConnectedDuration;
                                        }
                                        return true;
                                    }
                                }
                            }).length;
                        }
                        return 0;
                    }),
                    borderColor: c,
                    backgroundColor: c.replace(")", ", 0.2)").replace("rgb", "rgba"),
                });
            }
            return ds;
        }
    };

    const renderChart = () => {
        switch (activeTab) {
            case "overview":
                return (
                    <Bar
                        // @ts-expect-error ...
                        options={chartOptions}
                        data={{
                            labels: calls.map((c) => c.from).filter((v, i, a) => a.indexOf(v) === i),
                            // @ts-expect-error ...
                            datasets: getDataSet(),
                        }}
                    />
                );
            default:
                return (
                    <Line
                        // @ts-expect-error ...
                        options={chartOptions}
                        data={{
                            labels: dateLabels,
                            // @ts-expect-error ...
                            datasets: getDataSet(),
                        }}
                    />
                );
        }
    };

    return (
        <div className="modal d-block modal-blur modal-admin show" tabIndex={-1}>
            <div className="modal-dialog modal-dialog-centered" style={{ minWidth: "800px" }}>
                <div className="modal-content">
                    <div className="modal-header border-bottom border-secondary">
                        <h5 className="text-light mb-0 d-flex justify-content-between align-items-center">
                            <Icon.GraphUpArrow className="me-2" />
                            Analytics
                        </h5>
                        <button type="button" className="btn-close btn-close-white" onClick={onClose}></button>
                    </div>
                    <div className="modal-body">
                        <ul className="nav nav-tabs">
                            <li className="nav-item">
                                <button className={`nav-link btn-outline-light ${activeTab === "overview" ? "border-primary" : "text-light"}`} onClick={() => setActiveTab("overview")}>
                                    <Icon.Telephone className="me-1" />
                                    Overview
                                </button>
                            </li>
                            <li className="nav-item">
                                <button className={`nav-link btn-outline-light ${activeTab === "calls" ? "border-primary" : "text-light"}`} onClick={() => setActiveTab("calls")}>
                                    <Icon.Telephone className="me-1" />
                                    Calls
                                </button>
                            </li>
                            <li className="nav-item">
                                <button className={`nav-link ${activeTab === "conn_calls" ? "border-primary" : "text-light"}`} onClick={() => setActiveTab("conn_calls")}>
                                    <Icon.TelephoneFill className="me-1" />
                                    Connected Calls
                                </button>
                            </li>
                            <li className="nav-item">
                                <button className={`nav-link ${activeTab === "duration" ? "border-primary" : "text-light"}`} onClick={() => setActiveTab("duration")}>
                                    <Icon.Hourglass className="me-1" />
                                    Duration
                                </button>
                            </li>
                        </ul>

                        {renderChart()}
                    </div>
                </div>
            </div>
        </div>
    );
}

function Admin() {
    const [balance, setBalance] = useState<string>("-");
    const [TWStatus, setTWStatus] = useState<string | null>(null);
    const [user, setUser] = useState<IUser | null>(null);
    const [error, setError] = useState("");
    const [isSettingsModalShown, setSettingsModalShown] = useState(false);
    const [isUsersModalShown, setUsersModalShown] = useState(false);
    const [isRecordingsModalShown, setRecordingsModalShown] = useState(false);
    const [isStatsModalShown, setStatsModalShown] = useState(false);
    const [loadingState, setLoadingState] = useState(false);

    const token = localStorage.getItem("token") as string | null;

    const logout = () => {
        localStorage.removeItem("token");
        window.location.href = "/";
    };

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

    const getBalance = async () => {
        axios
            .get("/api/twilio/balance", { headers: { authorization: "Bearer " + token } })
            .then((res) => setBalance((res.data as number).toFixed(3) + "$"))
            .catch((_err) => {
                setBalance("-");
            });
    };

    const getTwilioStatus = async () => {
        axios
            .get("/api/twilio/status", { headers: { authorization: "Bearer " + token } })
            .then((res) => {
                if (res.data.status !== "ok") {
                    setTWStatus(res.data.message);
                } else {
                    setTWStatus(null);
                }
            })
            .catch((err) => {
                setError(`Failed to get Twilio status: ${err}`);
                console.error(err);
            })
            .finally(() => {
                setLoadingState(false);
            });
    };

    useEffect(() => {
        getTwilioStatus();
        getBalance();
    }, []);

    if ((user && !user.isAdmin) || !token) {
        return (
            <div className="panel-w text-danger">
                <Icon.ExclamationCircle className="me-3" size={40} />
                <span>Access Denied!</span>;
            </div>
        );
    }

    if (!user) {
        getUser();
        return (
            <div className="panel-w">
                <span>Logging in...</span>
            </div>
        );
    }

    if (error) {
        return (
            <div className="panel-w text-danger" style={{ whiteSpace: "pre-line" }}>
                <Icon.ExclamationTriangle className="me-3" size={40} />
                <span>{error.toString()}</span>
            </div>
        );
    }

    if (loadingState) {
        return (
            <div className="panel-w">
                <span>Loading...</span>
            </div>
        );
    }

    function onCloseSettings(saved: boolean) {
        if (saved) {
            setLoadingState(true);
            setTimeout(getTwilioStatus, 2500);
        }
        setSettingsModalShown(false);
    }

    return (
        <>
            {(isSettingsModalShown || TWStatus) && <SettingsModal token={token} logout={logout} setError={setError} onClose={onCloseSettings} TWStatus={TWStatus} />}
            {isUsersModalShown && <UsersModal token={token} logout={logout} setError={setError} onClose={() => setUsersModalShown(false)} />}
            {isRecordingsModalShown && <RecordingsModal token={token} logout={logout} setError={setError} onClose={() => setRecordingsModalShown(false)} />}
            {isStatsModalShown && <StatsModal token={token} logout={logout} setError={setError} onClose={() => setStatsModalShown(false)} />}
            <div className="panel-w">
                <div className="justify-content-between mt-1 admin-box">
                    <Icon.Person />
                    <span>{user.username}</span>
                    <div className="ms-auto mb-1">
                        {user.phone && <Icon.Telephone cursor="pointer" onClick={() => (window.location.href = "/")} />}
                        <Icon.GraphUpArrow
                            className="ms-2"
                            cursor="pointer"
                            onClick={(e) => {
                                e.preventDefault();
                                setStatsModalShown(true);
                            }}
                        />
                        <Icon.Mic
                            className="ms-2"
                            cursor="pointer"
                            onClick={(e) => {
                                e.preventDefault();
                                setRecordingsModalShown(true);
                            }}
                        />
                        <Icon.People
                            className="ms-2"
                            cursor="pointer"
                            onClick={(e) => {
                                e.preventDefault();
                                setUsersModalShown(true);
                            }}
                        />
                        <Icon.Gear
                            className="ms-2"
                            cursor="pointer"
                            onClick={(e) => {
                                e.preventDefault();
                                setSettingsModalShown(true);
                            }}
                        />
                        <Icon.BoxArrowRight className="ms-2" cursor="pointer" onClick={logout} />
                    </div>
                </div>
                <div className="justify-content-between mt-1 admin-box">
                    <Icon.Cash />
                    <span>{balance}</span>
                </div>
            </div>
        </>
    );
}

export default Admin;
