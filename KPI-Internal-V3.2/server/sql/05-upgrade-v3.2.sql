-- V3.2: DBA runs on KPI_INTERNAL after a tested backup, with the API stopped.
-- Adds nullable JSON columns only. Existing tasks, point history, periods and assignments are untouched.
USE [KPI_INTERNAL];
GO
SET XACT_ABORT ON;
BEGIN TRANSACTION;
IF COL_LENGTH('dbo.KpiSelfTasks','scoreBreakdown') IS NULL
BEGIN
 ALTER TABLE dbo.KpiSelfTasks ADD scoreBreakdown nvarchar(max) NULL;
 EXEC(N'ALTER TABLE dbo.KpiSelfTasks ADD CONSTRAINT CK_KpiSelfTasks_ScoreBreakdown CHECK(scoreBreakdown IS NULL OR ISJSON(scoreBreakdown)=1)');
END;
IF COL_LENGTH('dbo.KpiTaskDrafts','scoreBreakdown') IS NULL
BEGIN
 ALTER TABLE dbo.KpiTaskDrafts ADD scoreBreakdown nvarchar(max) NULL;
 EXEC(N'ALTER TABLE dbo.KpiTaskDrafts ADD CONSTRAINT CK_KpiTaskDrafts_ScoreBreakdown CHECK(scoreBreakdown IS NULL OR ISJSON(scoreBreakdown)=1)');
END;
COMMIT;
GO
