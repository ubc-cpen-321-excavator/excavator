import { UserModel, type UserDoc, type UserInput } from "../models/userModel";
import { User, type Name } from "../domain/user";
import { definedOnly } from "../utils/defined";

/**
 * Maps a User to the document stored in Mongo.
 *
 * @param user the User to store.
 * @returns the document, keyed by `googleId`, with no `undefined` fields.
 */
function toDoc(user: User): UserInput {
  return {
    googleId: user.id,
    name: {
      full: user.name.full,
      ...definedOnly({ family: user.name.family, given: user.name.given }),
    },
    ...definedOnly({ displayName: user.getChosenDisplayName() }),
  };
}

/**
 * Maps a stored Mongo document back to a User.
 *
 * @param doc the stored document.
 * @returns the User; `null` fields become `undefined`.
 */
function fromDoc(doc: UserDoc): User {
  const user = new User(doc.googleId, {
    full: doc.name.full,
    family: doc.name.family ?? undefined,
    given: doc.name.given ?? undefined,
  });
  if (doc.displayName) {
    user.setDisplayName(doc.displayName);
  }
  return user;
}

/**
 * Stores Users in the `users` collection. Does no validation; `UserService` does that.
 */
export class UserRepository {

  /**
   * @param id Google account ID.
   * @returns the stored User, or `undefined` if there is none.
   */
  async get(id: string): Promise<User | undefined> {
    const doc = await UserModel.findOne({ googleId: id }).lean<UserDoc>();
    return doc ? fromDoc(doc) : undefined;
  }

  /**
   * Gets the stored User, creating it first if there is none.
   * Atomic, so two first logins at once cannot create two users.
   * An existing user's stored name is kept, not overwritten.
   *
   * @param id Google account ID.
   * @param name used only if the User has to be created.
   * @returns the stored User.
   */
  async getOrCreate(id: string, name: Name): Promise<User> {
    const doc = await UserModel.findOneAndUpdate(
      { googleId: id },
      { $setOnInsert: toDoc(new User(id, name)) },
      { upsert: true, returnDocument: 'after' },
    ).lean<UserDoc>();

    // Never null: with `upsert` and `returnDocument: 'after'`, Mongo returns the found or inserted user.
    return fromDoc(doc);
  }

  /**
   * Inserts the User, or updates the stored one with the same ID.
   * Uses `$set` rather than a replace, so `createdAt` is kept.
   *
   * @param user the User to store.
   * @returns `true` if the write was acknowledged.
   */
  async set(user: User): Promise<boolean> {
    const { googleId, ...fields } = toDoc(user);
    const res = await UserModel.updateOne({ googleId }, { $set: fields }, { upsert: true });
    return res.acknowledged;
  }
}
