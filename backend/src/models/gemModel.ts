import { Schema, model, type InferSchemaType } from "mongoose";

/** GeoJSON point. MongoDB stores coordinates as [longitude, latitude]. */
const pointSchema = new Schema({
  type: { type: String, enum: ['Point'], default: 'Point', required: true },
  coordinates: { type: [Number], required: true },
}, { _id: false });

/** The Google Places place a Gem is. */
const placeSchema = new Schema({
  name: { type: String, required: true }, // Google Places resource name, e.g. "places/ChIJ..."
  displayName: { type: String },
  location: { type: pointSchema, required: true },
  // Google Places resource name of the place's first photo, e.g. "places/ChIJ.../photos/AXCi...".
  // Not sent to clients: they load the image through GET /gem/:pk/photo, which needs our API key.
  photoName: { type: String },
}, { _id: false });

/**
 * A Gem in the `gems` collection, keyed by `name` (the Google Places resource name, `places/<place ID>`).
 * See Requirements_and_Design.md section 4.2.
 */
const gemSchema = new Schema({
  name: { type: String, required: true, unique: true },
  place: { type: placeSchema, required: true },
  description: { type: String },
  type: { type: String }, // Google Places primary type, e.g. "cafe"

  // GemScore, 0–100, computed from quality and reviewCount (see domain/gemScore.ts)
  score: { type: Number },
  scoreTime: { type: Number }, // ms since epoch, same as Date.now()
  nicheness: { type: Number }, // 0–1, from reviewCount; fewer reviews = more niche
  quality: { type: Number }, // Google Places rating, 1.0–5.0
  reviewCount: { type: Number }, // Google Places review count (userRatingCount)
  ratingCount: { type: Number }, // Number of Excavator users' ratings (see ratingModel.ts)
  ratingAverage: { type: Number }, // Average of the Excavator users' ratings, 1–5
  // What the GemScore uses instead: the same ratings weighted by their raters' credibility and their age
  // (see domain/credibility.ts). ratingCount and ratingAverage stay as plain values, for display.
  credibleRatingAverage: { type: Number }, // Weighted average, 1–5
  credibleRatingWeight: { type: Number }, // Total weight: the ratings counted by credibility and age
  // Concurrent ratings: each rating takes the next ratingSeq after it is stored, and its totals are only
  // saved if no later rating's totals already were (ratingSeqApplied), so an older recount can't overwrite a newer one.
  ratingSeq: { type: Number }, // Ratings stored so far, counting changed ones
  ratingSeqApplied: { type: Number }, // ratingSeq of the rating whose totals are stored

  addedBy: { type: String }, // User id (Google sub) of the user who added the gem
}, { timestamps: true });

// For map browsing and the nearby gems feed ($near / $geoWithin).
gemSchema.index({ 'place.location': '2dsphere' });

// For filters and recommendations (sort by GemScore).
gemSchema.index({ type: 1 });
gemSchema.index({ score: -1 });

// Comments are in their own collection (commentModel.ts), keyed by gem name.
// TODO User photos and notes go in their own collections too, keyed by gem name.

/** A stored Gem document, as read back from Mongo. */
export type GemDoc = InferSchemaType<typeof gemSchema>;

/** What we write; createdAt / updatedAt are set by Mongoose. */
export type GemInput = Omit<GemDoc, 'createdAt' | 'updatedAt'>;

/** Mongoose model for the `gems` collection. */
export const GemModel = model('Gem', gemSchema);
