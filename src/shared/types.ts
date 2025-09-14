export interface IUser {
    id: number;
    username: string;
    password: string;
    phone: string;
    isAdmin: boolean;
}

export interface ICall {
    duration: number;
    date: Date;
    from: string;
    to: string;
}

export interface IFullCall extends ICall {
    sid: string;
    recordings: string;
    duration: number;
    date: Date;
    from: string;
    to: string;
    cost: string;
}
