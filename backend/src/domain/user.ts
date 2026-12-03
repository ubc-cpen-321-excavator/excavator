/** Longest display name accepted, in characters (after trimming). */
const DISPLAY_NAME_MAX_LENGTH = 50;

/**
 * A user's name from Google. Not everyone has a family or given name, so only `full` is certain, and
 * nothing should assume which part comes first.
 */
export interface Name {
  readonly full: string;
  readonly family?: string | undefined;
  readonly given?: string | undefined;
}

/**
 * A user of Excavator as the services use it: not Google's account, nor the stored document.
 */
export class User {
  /** Google account ID (`sub`). Also what Gems store in `addedBy`. */
  readonly id: string;
  readonly name: Name;
  private displayName?: string | undefined;

  constructor(id: string, name: Name) {
    this.id = id;
    this.name = name;
  }

  /** @returns the name shown to other users: the one they chose, or their Google name. */
  getDisplayName(): string {
    return this.displayName ?? this.name.full;
  }

  /** @returns the display name the user chose, or `undefined` if they never set one. */
  getChosenDisplayName(): string | undefined {
    return this.displayName;
  }

  setDisplayName(displayName: string): void {
    this.displayName = displayName;
  }

  /**
   * @returns the user's profile as the API returns it (`GET /user/me`).
   */
  toJSON(): { id: string; name: Name; displayName: string } {
    return { id: this.id, name: this.name, displayName: this.getDisplayName() };
  }
}

/**
 * Checks a display name a user wants to set.
 *
 * @param displayName value to check, usually taken straight from a request.
 * @returns `true` if it is a string that, once trimmed, is 1–50 characters with no control characters.
 */
export function isValidDisplayName(displayName: unknown): displayName is string {
  if (typeof displayName !== 'string') {
    return false;
  }

  const trimmed = displayName.trim();
  return trimmed.length > 0
    && trimmed.length <= DISPLAY_NAME_MAX_LENGTH
    && !/\p{Cc}/u.test(trimmed);
}
