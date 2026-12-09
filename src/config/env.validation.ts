import * as Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  APP_PORT: Joi.number().port().default(3000),
  MONGO_URI: Joi.string()
    .pattern(/^mongodb(\+srv)?:\/\//)
    .required()
    .messages({
      'string.pattern.base':
        'MONGO_URI має починатися з "mongodb://" або "mongodb+srv://"',
      'any.required': 'MONGO_URI не задано — скопіюйте .env.example у .env',
    }),
});
