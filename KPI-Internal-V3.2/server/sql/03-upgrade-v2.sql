-- V2: additive schema upgrade. Run on KPI_INTERNAL with DBA; stop NestJS beforehand.
-- No existing business data is deleted, and no existing task points are rewritten.
USE [KPI_INTERNAL];
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.KpiCatalogVersions','applyYear') IS NULL
BEGIN
 ALTER TABLE dbo.KpiCatalogVersions ADD applyYear smallint NULL, monthMask smallint NULL;
 EXEC(N'ALTER TABLE dbo.KpiCatalogVersions ADD CONSTRAINT CK_KpiVersions_Calendar CHECK(
  (applyYear IS NULL AND monthMask IS NULL) OR (applyYear IS NOT NULL AND monthMask IS NOT NULL AND applyYear BETWEEN 2000 AND 2100 AND monthMask BETWEEN 1 AND 4095)
 )');
END;
IF OBJECT_ID(N'dbo.KpiBatchItemRecipients',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiBatchItemRecipients(
  id varchar(64) NOT NULL PRIMARY KEY,
  batchItemId varchar(64) NOT NULL REFERENCES dbo.KpiBatchItems(id),
  staffId varchar(64) NOT NULL REFERENCES dbo.KpiStaff(id),
  CONSTRAINT UQ_KpiBatchItemRecipients UNIQUE(batchItemId,staffId)
 );
 -- V1 applied every item to every recipient in a batch.
 INSERT INTO dbo.KpiBatchItemRecipients(id,batchItemId,staffId)
 SELECT CONVERT(varchar(36),NEWID()),bi.id,br.staffId
 FROM dbo.KpiBatchItems bi JOIN dbo.KpiBatchRecipients br ON br.batchId=bi.batchId;
END;
IF OBJECT_ID(N'dbo.KpiTaskProposals',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiTaskProposals(
  id varchar(64) NOT NULL PRIMARY KEY,
  evaluationId varchar(64) NOT NULL REFERENCES dbo.KpiEvaluations(id),
  staffId varchar(64) NOT NULL REFERENCES dbo.KpiStaff(id),
  periodId varchar(64) NOT NULL REFERENCES dbo.KpiPeriods(id),
  name nvarchar(300) NOT NULL, description nvarchar(4000) NOT NULL,
  productTypeId varchar(64) NOT NULL REFERENCES dbo.KpiProductTypes(id),
  productLabel nvarchar(150) NOT NULL, quantity int NOT NULL CHECK(quantity BETWEEN 1 AND 100000), note nvarchar(2000) NOT NULL,
  status varchar(12) NOT NULL CHECK(status IN ('PENDING','APPROVED','REJECTED')),
  reviewNote nvarchar(2000) NOT NULL, reviewedBy varchar(64) NULL REFERENCES dbo.KpiUsers(id),
  reviewedAt bigint NULL, catalogVersionId varchar(64) NULL REFERENCES dbo.KpiCatalogVersions(id),
  assignmentId varchar(64) NULL REFERENCES dbo.KpiAssignments(id),
  approvedQuantity int NULL CHECK(approvedQuantity IS NULL OR approvedQuantity BETWEEN 1 AND 100000),
  revision varchar(36) NOT NULL, createdAt bigint NOT NULL, updatedAt bigint NOT NULL
 );
 CREATE INDEX IX_KpiTaskProposals_Status ON dbo.KpiTaskProposals(status,createdAt);
 CREATE INDEX IX_KpiTaskProposals_Evaluation ON dbo.KpiTaskProposals(evaluationId);
END;
GRANT SELECT,INSERT,DELETE ON dbo.KpiBatchItemRecipients TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiTaskProposals TO [kpi_internal_app];
COMMIT;
GO
