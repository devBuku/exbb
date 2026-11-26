import { JWTPayload } from "./auth.type";

declare global {
    namespace Express {
        // eslint-disable-next-line @typescript-eslint/no-empty-object-type
        interface User extends JWTPayload {}
        interface Request {
            user?: User;
        }
    }
}
