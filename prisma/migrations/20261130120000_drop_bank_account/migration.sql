-- Elevate does not store payment information (#271): the EFT bank account feature is gone,
-- and so is every saved account.
DROP TABLE "BankAccount";
