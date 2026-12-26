-- Tạo SQL Login kpi_internal_app riêng bằng SSMS trước khi chạy.
USE [KPI_INTERNAL];
GO
IF USER_ID(N'kpi_internal_app') IS NULL CREATE USER [kpi_internal_app] FOR LOGIN [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiUnits TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiStaff TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiUsers TO [kpi_internal_app];
GRANT SELECT,INSERT,DELETE ON dbo.KpiSessions TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiProductTypes TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiCatalog TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiCatalogVersions TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiCatalogTargets TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiPeriods TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiBatches TO [kpi_internal_app];
GRANT SELECT,INSERT,DELETE ON dbo.KpiBatchItems TO [kpi_internal_app];
GRANT SELECT,INSERT,DELETE ON dbo.KpiBatchRecipients TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiAssignments TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiCriterionTemplates TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiCriterionSections TO [kpi_internal_app];
GRANT SELECT,INSERT ON dbo.KpiCriterionItems TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiEvaluations TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiCriterionAnswers TO [kpi_internal_app];
GRANT SELECT,INSERT,UPDATE ON dbo.KpiTaskDrafts TO [kpi_internal_app];
GRANT INSERT,SELECT ON dbo.KpiAuditLogs TO [kpi_internal_app];
