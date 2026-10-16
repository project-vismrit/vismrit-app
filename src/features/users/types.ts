import { Id } from "../../../convex/_generated/dataModel";

export interface User {
  _id: Id<"users">;
  _creationTime: number;
  name: string;
  email: string;
}
