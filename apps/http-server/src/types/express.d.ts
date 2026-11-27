import type { JWTPayload } from "@repo/auth/types";

declare global {
    namespace Express {
        interface User extends JWTPayload {}
        interface Request {
            user?: User;
        }
    }
}
