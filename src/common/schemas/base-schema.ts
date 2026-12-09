import { SchemaOptions } from 'mongoose';

/**
 * Глобальні налаштування схем: документ віддається з рядковим id,
 * службові поля Mongo (__v) не потрапляють у відповідь.
 */
export const baseSchemaOptions: SchemaOptions = {
  timestamps: true,
  versionKey: false,
  toJSON: {
    virtuals: true,
    transform: (_doc, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  },
  toObject: { virtuals: true },
};
