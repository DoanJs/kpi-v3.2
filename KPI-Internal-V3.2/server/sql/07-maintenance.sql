-- KPI V3.4.1. Run as DBA before deploying the new API. Timestamps are Unix milliseconds.
SET XACT_ABORT ON;
IF DB_NAME() <> N'KPI_INTERNAL' OR OBJECT_ID(N'dbo.KpiRatingSettings',N'U') IS NULL
 THROW 51000, N'Chọn đúng cơ sở dữ liệu KPI_INTERNAL đã nâng cấp V3.4.', 1;
BEGIN TRANSACTION;
IF OBJECT_ID(N'dbo.KpiAppConfig',N'U') IS NULL
 CREATE TABLE dbo.KpiAppConfig(
  id varchar(64) NOT NULL PRIMARY KEY,
  [mode] varchar(12) NOT NULL CHECK ([mode] IN ('off','scheduled','active')),
  startsAt bigint NULL, expectedEndAt bigint NULL,
  [message] nvarchar(500) NOT NULL,
  revision varchar(36) NOT NULL, createdAt bigint NOT NULL, updatedAt bigint NOT NULL,
  CHECK ([mode]='off' OR startsAt IS NOT NULL),
  CHECK (expectedEndAt IS NULL OR expectedEndAt>startsAt)
 );
IF NOT EXISTS(SELECT 1 FROM dbo.KpiAppConfig WITH (UPDLOCK,HOLDLOCK) WHERE id='maintenance')
BEGIN
 DECLARE @now bigint=CONVERT(bigint,DATEDIFF(SECOND,'20000101',GETUTCDATE()))*1000+946684800000;
 INSERT dbo.KpiAppConfig(id,[mode],startsAt,expectedEndAt,[message],revision,createdAt,updatedAt)
 VALUES ('maintenance','off',NULL,NULL,N'',CONVERT(varchar(36),NEWID()),@now,@now);
END;
IF DATABASE_PRINCIPAL_ID('kpi_internal_app') IS NOT NULL
 GRANT SELECT, INSERT, UPDATE ON dbo.KpiAppConfig TO [kpi_internal_app];
COMMIT TRANSACTION;
