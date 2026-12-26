-- Run once as DBA on the target KPI database after backup, with server stopped.
SET XACT_ABORT ON;
IF OBJECT_ID(N'dbo.KpiReviewHistory',N'U') IS NULL OR COL_LENGTH('dbo.KpiSelfTasks','scoreBreakdown') IS NULL
 THROW 51000, N'Chọn đúng CSDL KPI đã nâng cấp V3.2.', 1;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.KpiEvaluations','selfRating') IS NULL
 ALTER TABLE dbo.KpiEvaluations ADD selfRating nvarchar(100) NULL;
IF OBJECT_ID(N'dbo.KpiRatingSettings',N'U') IS NULL
 CREATE TABLE dbo.KpiRatingSettings(
 id varchar(36) NOT NULL PRIMARY KEY,excellent int NOT NULL,good int NOT NULL,passMark int NOT NULL,
 revision varchar(36) NOT NULL,createdAt bigint NOT NULL,updatedAt bigint NOT NULL,
 CHECK(passMark>0 AND passMark<good AND good<excellent AND excellent<=100));
IF DATABASE_PRINCIPAL_ID('kpi_internal_app') IS NOT NULL
 GRANT SELECT,INSERT,UPDATE ON dbo.KpiRatingSettings TO [kpi_internal_app];
COMMIT TRANSACTION;
