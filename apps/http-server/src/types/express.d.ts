import { JWTPayload } from "./auth.type";

declare global {
    namespace Express {
        interface User extends JWTPayload {}
        interface Request {
            user?: User;
        }
    }
}
