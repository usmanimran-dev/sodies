import { BoxArrowInRight } from "react-bootstrap-icons";
import axios from "axios";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Login.css";

function Login() {
    const navigate = useNavigate();
    const [status, setStatus] = useState<string | null>(null);

    const checkApiHealth = async () => {
        const apiHealthRes = await axios.get("/api/health");
        if (apiHealthRes.data.status !== "ok") {
            setStatus("There was an issue with connecting to the server");
        }
    };

    const login = async (e: React.MouseEvent) => {
        e.preventDefault();
        try {
            const username = (document.getElementById("username") as HTMLInputElement).value;
            const password = (document.getElementById("password") as HTMLInputElement).value;
            const res = await axios.post("/api/user/login", { username, password });
            localStorage.setItem("token", res.data.token);
            navigate(0)
        } catch (err) {
            console.error(err);
            setStatus("Invalid credentials");
        }
    };

    checkApiHealth();

    return (
        <>
            <div className="panel-w login">
                <form>
                    <div className="form-floating mb-3">
                        <input type="text" className="form-control" id="username" placeholder="Agent" required />
                        <label>Username</label>
                    </div>
                    <div className="input-group">
                        <div className="form-floating">
                            <input type="password" className="form-control" id="password" placeholder="Password" required />
                            <label>Password</label>
                        </div>
                        <button type="submit" className="btn btn-outline-secondary" onClick={login}>
                            <BoxArrowInRight />
                        </button>
                    </div>
                </form>
                {status && (
                    <div className="alert alert-light mt-3 mb-0" role="alert">
                        {status}
                    </div>
                )}
            </div>
        </>
    );
}

export default Login;
