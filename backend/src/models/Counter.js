import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },
    seq: {
      type: Number,
      default: 0,
    },
  },
  {
    versionKey: false,
  }
);

export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

/**
 * Formats a monthly document number like INV-001-12-2026 or QUO-001-12-2026.
 */
export const formatMonthlyDocNumber = (prefix, seq, date = new Date()) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());
  const paddedSeq = String(seq).padStart(3, '0');
  return `${prefix}-${paddedSeq}-${month}-${year}`;
};

/**
 * Atomically increments a monthly counter keyed by prefix + YYYY + MM so
 * Quotation (QUO) and Invoice (INV) counters remain independent and reset each month.
 * Optional existsCheck guarantees zero collisions even with legacy documents.
 */
export const getNextMonthlyNumber = async (prefix, date = new Date(), existsCheck = null, minSeq = 0) => {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = String(date.getFullYear());
  const key = `${prefix}_${year}_${month}`;

  if (minSeq > 0) {
    await Counter.findOneAndUpdate(
      { _id: key, seq: { $lt: minSeq } },
      { $set: { seq: minSeq } }
    ).catch(async () => {
      // Document may not exist yet; create safely below
    });
    const existingCounter = await Counter.findById(key);
    if (!existingCounter) {
      try {
        await Counter.create({ _id: key, seq: minSeq });
      } catch {
        // Ignore duplicate key race; loop below handles atomic increment
      }
    } else if (existingCounter.seq < minSeq) {
      await Counter.updateOne({ _id: key, seq: { $lt: minSeq } }, { $set: { seq: minSeq } });
    }
  }

  for (let attempt = 0; attempt < 200; attempt++) {
    const updated = await Counter.findOneAndUpdate(
      { _id: key },
      { $inc: { seq: 1 } },
      { upsert: true, new: true }
    );
    const seq = updated.seq;
    const number = formatMonthlyDocNumber(prefix, seq, date);
    if (!existsCheck || !(await existsCheck(number))) {
      return { seq, number, month, year };
    }
  }

  throw new Error(`Unable to generate a unique ${prefix} document number.`);
};
