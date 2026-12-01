-- CreateTable
CREATE TABLE "OrderQuote" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "providerCallId" TEXT NOT NULL,
    "toolCallId" TEXT NOT NULL,
    "items" JSONB NOT NULL,
    "total" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderQuote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "OrderQuote_restaurantId_providerCallId_toolCallId_key" ON "OrderQuote"("restaurantId", "providerCallId", "toolCallId");

-- AddForeignKey
ALTER TABLE "OrderQuote" ADD CONSTRAINT "OrderQuote_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

