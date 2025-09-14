import fs from "fs";
import { type IUser } from "@/shared/types";

const SECRET_KEY = 'OYAkiCOODczR2BNpHs5keiyLOcOpBqHmynryAceVEwS3bxk6EhLFh73IZ1hNmlt1gytbYsymE0cblCj7wJ8GSRUj3EFBVCjKVJBBtP';

const file = "data.json";

let data: {
    users: IUser[];
    accountSID: string;
    accountToken: string;
    APISID: string;
    APIToken: string;
    appSID: string;
    voiceURL: string;
    callConnectedDuration: number;
    backgroundPhotoURL: string;
} = {
    users: [],
    accountSID: "",
    accountToken: "",
    APISID: "",
    APIToken: "",
    appSID: "",
    voiceURL: "https://handler.twilio.com/twiml/EH5993159bed734e4d3f73b338a2bf6128",
    callConnectedDuration: 30,
    backgroundPhotoURL: "",
};

const save = () => {
    fs.writeFileSync(file, JSON.stringify(data, null, 4));
};

const writeOver = (_data: any) => {
    data = { ...data, ..._data };
    save();
}

const addUser = (user: IUser): IUser => {
    if (!data.users) {
        data.users = [];
    }
    user.id = data.users.length ? Math.max(...data.users.map((u) => u.id)) + 1 : 1;
    data.users.push(user);
    save();
    return user;
};

const removeUser = (id: number) => {
    data.users = data.users.filter((user) => user.id !== id);
    save();
};

if (fs.existsSync(file)) {
    writeOver(JSON.parse(fs.readFileSync(file, "utf-8")));
}

export { SECRET_KEY, data, save, writeOver, addUser, removeUser };