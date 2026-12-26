-- Chạy bằng DBA. Database mới, không đụng tới KPI_DB cũ.
IF DB_ID(N'KPI_INTERNAL') IS NULL CREATE DATABASE [KPI_INTERNAL];
GO
