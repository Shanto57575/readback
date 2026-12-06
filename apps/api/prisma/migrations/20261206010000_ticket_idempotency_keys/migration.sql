-- Every tool call a ticket has answered, so a resent older call can't bring back a replaced order.
ALTER TABLE "KitchenTicket" ADD COLUMN "idempotencyKeys" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Existing tickets have answered their current tool call.
UPDATE "KitchenTicket" SET "idempotencyKeys" = ARRAY["idempotencyKey"];

-- Tickets are looked up by call on every event, report and submit.
CREATE INDEX "KitchenTicket_restaurantId_providerCallId_idx" ON "KitchenTicket"("restaurantId", "providerCallId");
