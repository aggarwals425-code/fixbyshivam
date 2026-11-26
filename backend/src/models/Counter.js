import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    seq: { type: Number, default: 1000 },
  },
  { versionKey: false }
);

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically increments and returns a formatted unique code such as CUST-1001 or INV-2026-0001.
 */
export async function getNextCode(key, prefix, { startAt = 1000, pad = 4 } = {}) {
  const doc = await Counter.findOneAndUpdate(
    { _id: key },
    [
      {
        $set: {
          seq: {
            $add: [{ $ifNull: ['$seq', startAt] }, 1],
          },
        },
      },
    ],
    { upsert: true, new: true }
  );
  const numStr = String(doc.seq).padStart(pad, '0');
  return `${prefix}-${numStr}`;
}

export default Counter;
