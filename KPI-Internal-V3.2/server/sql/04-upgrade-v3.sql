-- V3: additive migration; stop API, back up KPI_INTERNAL, run as DBA after 03.
USE [KPI_INTERNAL];
GO
SET XACT_ABORT ON;
BEGIN TRAN;
IF COL_LENGTH('dbo.KpiPeriods','kind') IS NULL
BEGIN
 ALTER TABLE dbo.KpiPeriods ADD kind varchar(12) NOT NULL CONSTRAINT DF_KpiPeriods_Kind DEFAULT('MONTH') WITH VALUES;
 ALTER TABLE dbo.KpiPeriods DROP CONSTRAINT UQ_KpiPeriods;
 EXEC(N'ALTER TABLE dbo.KpiPeriods ADD CONSTRAINT UQ_KpiPeriods_V3 UNIQUE([year],[month],kind), CONSTRAINT CK_KpiPeriods_Kind CHECK(kind=''MONTH'' OR (kind=''QUARTER'' AND [month] IN(1,4,7,10)) OR (kind=''YEAR'' AND [month]=1))');
END;
IF COL_LENGTH('dbo.KpiEvaluations','managementTotal') IS NULL
 ALTER TABLE dbo.KpiEvaluations ADD managementTotal int NULL, managementPassed int NULL, managementNote nvarchar(2000) NULL;
IF COL_LENGTH('dbo.KpiTaskDrafts','lateFactor') IS NULL
 ALTER TABLE dbo.KpiTaskDrafts ADD lateFactor decimal(5,4) NULL CHECK(lateFactor BETWEEN 0 AND 1);
IF OBJECT_ID('dbo.KpiPersonalCatalog','U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiPersonalCatalog(
 id varchar(64) PRIMARY KEY, staffId varchar(64) NOT NULL REFERENCES dbo.KpiStaff(id),
 name nvarchar(300) NOT NULL, description nvarchar(4000) NOT NULL,
 productTypeId varchar(64) NOT NULL REFERENCES dbo.KpiProductTypes(id), productLabel nvarchar(150) NOT NULL,
 unitPoints decimal(19,4) NOT NULL CHECK(unitPoints>0), applyYear smallint NOT NULL CHECK(applyYear BETWEEN 2000 AND 2100),
 monthMask smallint NOT NULL CHECK(monthMask BETWEEN 1 AND 4095), active bit NOT NULL,
 revision varchar(36) NOT NULL, createdAt bigint NOT NULL, updatedAt bigint NOT NULL
 );
 CREATE INDEX IX_KpiPersonalCatalog_Staff ON dbo.KpiPersonalCatalog(staffId,applyYear);
END;
IF OBJECT_ID('dbo.KpiSelfTasks','U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiSelfTasks(
 id varchar(64) PRIMARY KEY, evaluationId varchar(64) NOT NULL REFERENCES dbo.KpiEvaluations(id),
 source varchar(12) NOT NULL CHECK(source IN('SHARED','PERSONAL')), sourceId varchar(64) NOT NULL, sourceRevision varchar(36) NOT NULL,
 catalogId varchar(64) NULL, catalogCode nvarchar(60) NOT NULL,
 taskName nvarchar(300) NOT NULL, productLabel nvarchar(150) NOT NULL, description nvarchar(4000) NOT NULL,
 unitPoints decimal(19,4) NOT NULL CHECK(unitPoints>0), quantity int NOT NULL CHECK(quantity BETWEEN 1 AND 100000),
 assignedPoints decimal(19,4) NOT NULL, keyGroup nvarchar(100) NOT NULL, ruleReference nvarchar(500) NOT NULL,
 completedQty int NULL, qualityOk int NULL, qualityAbove int NULL, qualityRevise int NULL,
 progressOnTime int NULL, progressAhead int NULL, progressLate int NULL, lateFactor decimal(5,4) NULL CHECK(lateFactor BETWEEN 0 AND 1),
 note nvarchar(2000) NOT NULL, createdAt bigint NOT NULL,
 CONSTRAINT UQ_KpiSelfTasks_Source UNIQUE(evaluationId,source,sourceId)
 );
 CREATE INDEX IX_KpiSelfTasks_Evaluation ON dbo.KpiSelfTasks(evaluationId);
END;
IF OBJECT_ID('dbo.KpiReviewHistory','U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiReviewHistory(
 id varchar(64) PRIMARY KEY,evaluationId varchar(64) NOT NULL REFERENCES dbo.KpiEvaluations(id),
 actorId varchar(64) NOT NULL REFERENCES dbo.KpiUsers(id),actorName nvarchar(200) NOT NULL,
 action varchar(20) NOT NULL CHECK(action IN('SUBMIT','APPROVE','RETURN')),
 level tinyint NOT NULL, note nvarchar(2000) NOT NULL, snapshot nvarchar(max) NOT NULL, createdAt bigint NOT NULL
 );
 CREATE INDEX IX_KpiReviewHistory_Eval ON dbo.KpiReviewHistory(evaluationId,createdAt);
END;
GRANT SELECT,INSERT,UPDATE ON dbo.KpiPersonalCatalog TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE,DELETE ON dbo.KpiSelfTasks TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiReviewHistory TO [kpi_internal_app];
COMMIT;
GO
