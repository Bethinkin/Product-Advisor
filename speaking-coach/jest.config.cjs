module.exports = {
  preset: "jest-expo/ios",
  testMatch: ["<rootDir>/tests/app/**/*.test.ts?(x)"],
  modulePathIgnorePatterns: ["<rootDir>/supabase/"],
};
