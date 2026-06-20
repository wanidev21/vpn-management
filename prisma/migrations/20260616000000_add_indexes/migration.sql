-- CreateIndex
CREATE INDEX "VpnRequest_status_idx" ON "VpnRequest"("status");

-- CreateIndex
CREATE INDEX "VpnRequest_usagePeriodStart_idx" ON "VpnRequest"("usagePeriodStart");

-- CreateIndex
CREATE INDEX "VpnRequest_status_usagePeriodEnd_idx" ON "VpnRequest"("status", "usagePeriodEnd");

-- CreateIndex
CREATE INDEX "Comment_requestId_idx" ON "Comment"("requestId");

-- CreateIndex
CREATE INDEX "ChangeHistory_requestId_idx" ON "ChangeHistory"("requestId");
