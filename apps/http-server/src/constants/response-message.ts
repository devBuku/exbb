export default {
  SUCCESS: "Operation has been successfull",
  SOMETHIN_WENT_WRONG: "something went wrong",
  NOT_FOUND: (entity: string) => {
    return `${entity} not found`;
  },
  TO_MANY_REQUESTS: `Too many request! Please try again after some time`,
  UNAUTHORIZED: `Unauthorized!`,
};
