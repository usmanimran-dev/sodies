import { Route, Routes } from "react-router-dom";
import Admin from "./Admin";
import Login from "./Login";
import Panel from "./Panel";
import "../../node_modules/bootstrap/dist/css/bootstrap.css";
import "./app.css";

function App() {
    const token = localStorage.getItem("token") as string | null;
    if (!token) {
        return <Login />;
    }

    return (
        <Routes>
            <Route path="/" element={<Panel />} />
            <Route path="/admin" element={<Admin />} />
        </Routes>
    );
}

export default function AppRoot() {
    return (
        <div className="container-fluid d-flex justify-content-center align-items-center vh-100" data-bs-theme="dark">
            <App />
        </div>
    );
}
