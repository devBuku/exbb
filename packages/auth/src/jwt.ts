import jwt from "jsonwebtoken";

const generateToken = function (
  payload: object,
  secret: string,
  options?: object,
): string {
  return jwt.sign(payload, secret, options);
};

const verifyToken = function (token: string, secret: string): object | null {
  try {
    return jwt.verify(token, secret) as object;
  } catch (error) {
    return null;
  }
};

export { generateToken, verifyToken };
