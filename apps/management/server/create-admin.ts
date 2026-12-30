import { input, password } from '@inquirer/prompts';
import { createFirstAdmin, validateAccountName, validateEmail, validatePassword } from './accounts.js';

const main = async (): Promise<void> => {
  const firstName = await input({
    message: 'Admin first name:',
    validate: (value) => validateAccountName(value) || 'Enter a first name.',
  });
  const lastName = await input({
    message: 'Admin last name:',
    validate: (value) => validateAccountName(value) || 'Enter a last name.',
  });
  const email = await input({
    message: 'Admin email:',
    validate: (value) => validateEmail(value) || 'Enter a valid email address.',
  });
  const adminPassword = await password({
    message: 'Admin password (minimum 8 characters):',
    mask: '*',
    validate: (value) => validatePassword(value) || 'Use at least 8 characters and no more than 1024 UTF-8 bytes.',
  });
  await password({
    message: 'Confirm password:',
    mask: '*',
    validate: (value) => value === adminPassword || 'Passwords do not match. Please try again.',
  });

  await createFirstAdmin(firstName, lastName, email, adminPassword);
  process.stdout.write(`Administrator account "${email}" created.\n`);
};

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
