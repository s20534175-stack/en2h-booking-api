import {
  registerDecorator,
  ValidationArguments,
  ValidationOptions,
} from 'class-validator';

/**
 * Ensures a YYYY-MM-DD date string is today or in the future.
 * Enforces the business rule: "Booking dates cannot be in the past."
 */
export function IsNotPastDate(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNotPastDate',
      target: object.constructor,
      propertyName,
      options: validationOptions,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return false;
          const inputDate = new Date(`${value}T00:00:00`);
          if (Number.isNaN(inputDate.getTime())) return false;

          const today = new Date();
          today.setHours(0, 0, 0, 0);

          return inputDate.getTime() >= today.getTime();
        },
        defaultMessage(args: ValidationArguments) {
          return `${args.property} cannot be in the past`;
        },
      },
    });
  };
}
