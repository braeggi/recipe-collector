/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

export default getViteConfig({
  test: {
    include: ['tests/tmp/**/*.test.ts'],
    passWithNoTests: true,
  },
});
