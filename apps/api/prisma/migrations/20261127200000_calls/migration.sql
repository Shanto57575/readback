-- CreateEnum
CREATE TYPE "SnapshotKind" AS ENUM ('requested', 'confirmed', 'sent');

-- CreateEnum
CREATE TYPE "SnapshotSource" AS ENUM ('analysis', 'structured_output', 'tool_call');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('high', 'medium', 'low');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('open', 'confirmed_error', 'false_positive');

-- CreateEnum
CREATE TYPE "AuthMode" AS ENUM ('bearer', 'hmac');

-- CreateEnum
CREATE TYPE "TicketStatus" AS ENUM ('new', 'preparing', 'ready', 'done');

-- CreateTable
CREATE TABLE "Call" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "providerCallId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "endedReason" TEXT,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "durationSec" INTEGER,
    "costMicros" INTEGER,
    "detectedLanguage" TEXT,
    "transcriptOriginal" TEXT,
    "summaryEn" TEXT,
    "transcriberConfig" TEXT,
    "raw" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Call_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderSnapshot" (
    "id" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "kind" "SnapshotKind" NOT NULL,
    "items" JSONB NOT NULL,
    "statedTotal" INTEGER,
    "source" "SnapshotSource" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Finding" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "callId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "severity" "Severity" NOT NULL,
    "message" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "reviewStatus" "ReviewStatus" NOT NULL DEFAULT 'open',
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Finding_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderConnection" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'vapi',
    "authMode" "AuthMode" NOT NULL DEFAULT 'bearer',
    "secretEncrypted" TEXT NOT NULL,
    "assistantId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WebhookEvent" (
    "id" TEXT NOT NULL,
    "connectionId" TEXT NOT NULL,
    "dedupKey" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processedAt" TIMESTAMP(3),
    "error" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailySpend" (
    "restaurantId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "spendMicros" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DailySpend_pkey" PRIMARY KEY ("restaurantId","date")
);

-- CreateTable
CREATE TABLE "KitchenTicket" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "callId" TEXT,
    "providerCallId" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "total" INTEGER NOT NULL,
    "status" "TicketStatus" NOT NULL DEFAULT 'new',
    "idempotencyKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KitchenTicket_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Call_restaurantId_id_idx" ON "Call"("restaurantId", "id");

-- CreateIndex
CREATE UNIQUE INDEX "Call_restaurantId_providerCallId_key" ON "Call"("restaurantId", "providerCallId");

-- CreateIndex
CREATE UNIQUE INDEX "OrderSnapshot_callId_kind_key" ON "OrderSnapshot"("callId", "kind");

-- CreateIndex
CREATE INDEX "Finding_restaurantId_reviewStatus_idx" ON "Finding"("restaurantId", "reviewStatus");

-- CreateIndex
CREATE INDEX "Finding_callId_idx" ON "Finding"("callId");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderConnection_restaurantId_key" ON "ProviderConnection"("restaurantId");

-- CreateIndex
CREATE INDEX "WebhookEvent_processedAt_idx" ON "WebhookEvent"("processedAt");

-- CreateIndex
CREATE UNIQUE INDEX "WebhookEvent_connectionId_dedupKey_key" ON "WebhookEvent"("connectionId", "dedupKey");

-- CreateIndex
CREATE INDEX "KitchenTicket_restaurantId_id_idx" ON "KitchenTicket"("restaurantId", "id");

-- CreateIndex
CREATE INDEX "KitchenTicket_callId_idx" ON "KitchenTicket"("callId");

-- CreateIndex
CREATE UNIQUE INDEX "KitchenTicket_restaurantId_idempotencyKey_key" ON "KitchenTicket"("restaurantId", "idempotencyKey");

-- AddForeignKey
ALTER TABLE "Call" ADD CONSTRAINT "Call_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderSnapshot" ADD CONSTRAINT "OrderSnapshot_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Finding" ADD CONSTRAINT "Finding_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderConnection" ADD CONSTRAINT "ProviderConnection_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WebhookEvent" ADD CONSTRAINT "WebhookEvent_connectionId_fkey" FOREIGN KEY ("connectionId") REFERENCES "ProviderConnection"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailySpend" ADD CONSTRAINT "DailySpend_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KitchenTicket" ADD CONSTRAINT "KitchenTicket_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KitchenTicket" ADD CONSTRAINT "KitchenTicket_callId_fkey" FOREIGN KEY ("callId") REFERENCES "Call"("id") ON DELETE SET NULL ON UPDATE CASCADE;

