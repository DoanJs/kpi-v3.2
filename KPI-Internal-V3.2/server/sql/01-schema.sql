USE [KPI_INTERNAL];
GO
SET XACT_ABORT ON;
BEGIN TRAN;
IF OBJECT_ID(N'dbo.KpiUnits',N'U') IS NULL
CREATE TABLE dbo.KpiUnits (
 id varchar(64) NOT NULL PRIMARY KEY, code nvarchar(60) NOT NULL UNIQUE, name nvarchar(200) NOT NULL,
 parentId varchar(64) NULL REFERENCES dbo.KpiUnits(id), active bit NOT NULL, revision varchar(36) NOT NULL,
 createdAt bigint NOT NULL, updatedAt bigint NOT NULL,
 CONSTRAINT CK_KpiUnits_NoSelf CHECK(parentId IS NULL OR parentId<>id)
);
IF OBJECT_ID(N'dbo.KpiStaff',N'U') IS NULL
CREATE TABLE dbo.KpiStaff (
 id varchar(64) NOT NULL PRIMARY KEY, code nvarchar(60) NOT NULL UNIQUE, fullName nvarchar(200) NOT NULL,
 unitId varchar(64) NOT NULL REFERENCES dbo.KpiUnits(id), subjectType varchar(20) NOT NULL CHECK(subjectType IN('LANH_DAO','CHI_HUY','CBCS')),
 rankName nvarchar(100) NOT NULL, positionName nvarchar(150) NOT NULL, specialty nvarchar(200) NOT NULL,
 approvalLevels tinyint NOT NULL CHECK(approvalLevels IN(1,2)), reviewer1Id varchar(64) NULL REFERENCES dbo.KpiStaff(id),
 reviewer2Id varchar(64) NULL REFERENCES dbo.KpiStaff(id), active bit NOT NULL, revision varchar(36) NOT NULL, createdAt bigint NOT NULL,updatedAt bigint NOT NULL,
 CONSTRAINT CK_KpiStaff_Reviewers CHECK((reviewer1Id IS NULL OR reviewer1Id<>id) AND (reviewer2Id IS NULL OR reviewer2Id<>id) AND (reviewer1Id IS NULL OR reviewer2Id IS NULL OR reviewer1Id<>reviewer2Id))
);
IF OBJECT_ID(N'dbo.KpiUsers',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiUsers (
 id varchar(64) NOT NULL PRIMARY KEY, username nvarchar(100) NOT NULL, usernameNorm nvarchar(100) NOT NULL UNIQUE,
 passwordHash varchar(300) NOT NULL, displayName nvarchar(200) NOT NULL,
 role varchar(16) NOT NULL CHECK(role IN('ADMIN','MANAGER','MEMBER')),
 staffId varchar(64) NULL REFERENCES dbo.KpiStaff(id),scopeUnitId varchar(64) NULL REFERENCES dbo.KpiUnits(id),
 active bit NOT NULL, revision varchar(36) NOT NULL,createdAt bigint NOT NULL,updatedAt bigint NOT NULL,
 CONSTRAINT CK_KpiUsers_Scope CHECK((role='ADMIN') OR (role='MANAGER' AND scopeUnitId IS NOT NULL) OR (role='MEMBER' AND staffId IS NOT NULL))
 );
 CREATE UNIQUE INDEX UX_KpiUsers_Staff ON dbo.KpiUsers(staffId) WHERE staffId IS NOT NULL;
END
IF OBJECT_ID(N'dbo.KpiSessions',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiSessions(id varchar(64) NOT NULL PRIMARY KEY, userId varchar(64) NOT NULL REFERENCES dbo.KpiUsers(id), expiresAt bigint NOT NULL,createdAt bigint NOT NULL);
 CREATE INDEX IX_KpiSessions_User ON dbo.KpiSessions(userId);
END
IF OBJECT_ID(N'dbo.KpiProductTypes',N'U') IS NULL
CREATE TABLE dbo.KpiProductTypes(id varchar(64) NOT NULL PRIMARY KEY,code nvarchar(60) NOT NULL UNIQUE,name nvarchar(150) NOT NULL,active bit NOT NULL,revision varchar(36) NOT NULL,createdAt bigint NOT NULL,updatedAt bigint NOT NULL);
IF OBJECT_ID(N'dbo.KpiCatalog',N'U') IS NULL
CREATE TABLE dbo.KpiCatalog(id varchar(64) NOT NULL PRIMARY KEY,code nvarchar(60) NOT NULL UNIQUE,ownerUnitId varchar(64) NULL REFERENCES dbo.KpiUnits(id),createdBy varchar(64) NOT NULL REFERENCES dbo.KpiUsers(id),createdAt bigint NOT NULL);
IF OBJECT_ID(N'dbo.KpiCatalogVersions',N'U') IS NULL
CREATE TABLE dbo.KpiCatalogVersions(
 id varchar(64) NOT NULL PRIMARY KEY,catalogId varchar(64) NOT NULL REFERENCES dbo.KpiCatalog(id),versionNo int NOT NULL,
 name nvarchar(300) NOT NULL,description nvarchar(4000) NOT NULL,productTypeId varchar(64) NOT NULL REFERENCES dbo.KpiProductTypes(id),
 productLabel nvarchar(150) NOT NULL,unitPoints decimal(19,4) NOT NULL CHECK(unitPoints>=0),
 validFrom int NOT NULL,validTo int NULL,ruleReference nvarchar(500) NOT NULL,keyGroup nvarchar(100) NOT NULL,
 state varchar(12) NOT NULL CHECK(state IN('DRAFT','PUBLISHED')),createdBy varchar(64) NOT NULL REFERENCES dbo.KpiUsers(id),
 createdAt bigint NOT NULL,publishedAt bigint NULL,revision varchar(36) NOT NULL,updatedAt bigint NOT NULL,
 CONSTRAINT UQ_KpiCatalogVersions_Ver UNIQUE(catalogId,versionNo),
 CONSTRAINT CK_KpiCatalogVersions_Dates CHECK(validTo IS NULL OR validTo>=validFrom)
);
IF OBJECT_ID(N'dbo.KpiCatalogTargets',N'U') IS NULL
CREATE TABLE dbo.KpiCatalogTargets(id varchar(64) NOT NULL PRIMARY KEY,versionId varchar(64) NOT NULL REFERENCES dbo.KpiCatalogVersions(id),subjectType varchar(20) NOT NULL CHECK(subjectType IN('LANH_DAO','CHI_HUY','CBCS')),CONSTRAINT UQ_KpiCatalogTargets UNIQUE(versionId,subjectType));
IF OBJECT_ID(N'dbo.KpiPeriods',N'U') IS NULL
CREATE TABLE dbo.KpiPeriods(
 id varchar(64) NOT NULL PRIMARY KEY,[year] smallint NOT NULL CHECK([year] BETWEEN 2000 AND 2100),[month] tinyint NOT NULL CHECK([month] BETWEEN 1 AND 12),
 label nvarchar(100) NOT NULL,state varchar(12) NOT NULL CHECK(state IN('PLANNING','OPEN','CLOSED')),
 dueDate date NULL,revision varchar(36) NOT NULL,createdAt bigint NOT NULL,updatedAt bigint NOT NULL,CONSTRAINT UQ_KpiPeriods UNIQUE([year],[month])
);
IF OBJECT_ID(N'dbo.KpiBatches',N'U') IS NULL
CREATE TABLE dbo.KpiBatches(id varchar(64) NOT NULL PRIMARY KEY,periodId varchar(64) NOT NULL REFERENCES dbo.KpiPeriods(id),ownerUnitId varchar(64) NULL REFERENCES dbo.KpiUnits(id),name nvarchar(200) NOT NULL,state varchar(12) NOT NULL CHECK(state IN('DRAFT','PUBLISHED')),createdBy varchar(64) NOT NULL REFERENCES dbo.KpiUsers(id),createdAt bigint NOT NULL,updatedAt bigint NOT NULL,publishedAt bigint NULL,revision varchar(36) NOT NULL);
IF OBJECT_ID(N'dbo.KpiBatchItems',N'U') IS NULL
CREATE TABLE dbo.KpiBatchItems(id varchar(64) NOT NULL PRIMARY KEY,batchId varchar(64) NOT NULL REFERENCES dbo.KpiBatches(id),catalogVersionId varchar(64) NOT NULL REFERENCES dbo.KpiCatalogVersions(id),quantity int NOT NULL CHECK(quantity BETWEEN 1 AND 100000),dueDate date NULL,note nvarchar(1000) NOT NULL,CONSTRAINT UQ_KpiBatchItems UNIQUE(batchId,catalogVersionId));
IF OBJECT_ID(N'dbo.KpiBatchRecipients',N'U') IS NULL
CREATE TABLE dbo.KpiBatchRecipients(id varchar(64) NOT NULL PRIMARY KEY,batchId varchar(64) NOT NULL REFERENCES dbo.KpiBatches(id),staffId varchar(64) NOT NULL REFERENCES dbo.KpiStaff(id),CONSTRAINT UQ_KpiBatchRecipients UNIQUE(batchId,staffId));
IF OBJECT_ID(N'dbo.KpiAssignments',N'U') IS NULL
BEGIN
 CREATE TABLE dbo.KpiAssignments(
 id varchar(64) NOT NULL PRIMARY KEY,batchId varchar(64) NOT NULL REFERENCES dbo.KpiBatches(id),periodId varchar(64) NOT NULL REFERENCES dbo.KpiPeriods(id),
 staffId varchar(64) NOT NULL REFERENCES dbo.KpiStaff(id),catalogId varchar(64) NOT NULL REFERENCES dbo.KpiCatalog(id),catalogVersionId varchar(64) NOT NULL REFERENCES dbo.KpiCatalogVersions(id),
 subjectType varchar(20) NOT NULL,unitIdSnapshot varchar(64) NOT NULL,staffNameSnapshot nvarchar(200) NOT NULL,unitNameSnapshot nvarchar(200) NOT NULL,
 catalogCode nvarchar(60) NOT NULL,taskName nvarchar(300) NOT NULL,productLabel nvarchar(150) NOT NULL,description nvarchar(4000) NOT NULL,
 unitPoints decimal(19,4) NOT NULL,quantity int NOT NULL CHECK(quantity>0),assignedPoints decimal(19,4) NOT NULL,
 keyGroup nvarchar(100) NOT NULL,ruleReference nvarchar(500) NOT NULL,dueDate date NULL,note nvarchar(1000) NOT NULL,createdAt bigint NOT NULL,
 CONSTRAINT UQ_KpiAssignments UNIQUE(periodId,staffId,catalogId)
 );
 CREATE INDEX IX_KpiAssignments_StaffPeriod ON dbo.KpiAssignments(staffId,periodId);
END
IF OBJECT_ID(N'dbo.KpiCriterionTemplates',N'U') IS NULL
CREATE TABLE dbo.KpiCriterionTemplates(id varchar(64) NOT NULL PRIMARY KEY,code varchar(32) NOT NULL,sourceLabel nvarchar(40) NOT NULL,sourceFile nvarchar(300) NOT NULL,sourceHash varchar(64) NOT NULL,versionName varchar(50) NOT NULL,scale decimal(8,2) NOT NULL,CONSTRAINT UQ_KpiCriterionTemplates UNIQUE(code,versionName));
IF OBJECT_ID(N'dbo.KpiCriterionSections',N'U') IS NULL
CREATE TABLE dbo.KpiCriterionSections(id varchar(64) NOT NULL PRIMARY KEY,templateId varchar(64) NOT NULL REFERENCES dbo.KpiCriterionTemplates(id),code varchar(20) NOT NULL,title nvarchar(1000) NOT NULL,maxPoints decimal(8,2) NOT NULL,sortOrder int NOT NULL,CONSTRAINT UQ_KpiCriterionSections UNIQUE(templateId,code));
IF OBJECT_ID(N'dbo.KpiCriterionItems',N'U') IS NULL
CREATE TABLE dbo.KpiCriterionItems(id varchar(64) NOT NULL PRIMARY KEY,sectionId varchar(64) NOT NULL REFERENCES dbo.KpiCriterionSections(id),code varchar(20) NOT NULL,printedLabel nvarchar(20) NULL,description nvarchar(max) NOT NULL,maxPoints decimal(8,2) NOT NULL,sortOrder int NOT NULL,CONSTRAINT UQ_KpiCriterionItems UNIQUE(sectionId,code));
IF OBJECT_ID(N'dbo.KpiEvaluations',N'U') IS NULL
CREATE TABLE dbo.KpiEvaluations(
 id varchar(64) NOT NULL PRIMARY KEY,staffId varchar(64) NOT NULL REFERENCES dbo.KpiStaff(id),periodId varchar(64) NOT NULL REFERENCES dbo.KpiPeriods(id),
 templateId varchar(64) NOT NULL REFERENCES dbo.KpiCriterionTemplates(id),subjectType varchar(20) NOT NULL,
 staffNameSnapshot nvarchar(200) NOT NULL,unitNameSnapshot nvarchar(200) NOT NULL,rankSnapshot nvarchar(100) NOT NULL,positionSnapshot nvarchar(150) NOT NULL,specialtySnapshot nvarchar(200) NOT NULL,
 reviewer1Id varchar(64) NULL REFERENCES dbo.KpiStaff(id),reviewer2Id varchar(64) NULL REFERENCES dbo.KpiStaff(id),approvalLevels tinyint NOT NULL CHECK(approvalLevels IN(1,2)),
 state varchar(20) NOT NULL CHECK(state IN('DRAFT','SUBMITTED','UNIT_REVIEWED','LOCKED','RETURNED')),
 revision varchar(36) NOT NULL,createdAt bigint NOT NULL,updatedAt bigint NOT NULL,CONSTRAINT UQ_KpiEvaluations UNIQUE(staffId,periodId)
);
IF OBJECT_ID(N'dbo.KpiCriterionAnswers',N'U') IS NULL
CREATE TABLE dbo.KpiCriterionAnswers(id varchar(64) NOT NULL PRIMARY KEY,evaluationId varchar(64) NOT NULL REFERENCES dbo.KpiEvaluations(id),itemId varchar(64) NOT NULL REFERENCES dbo.KpiCriterionItems(id),answer varchar(12) NULL CHECK(answer IN('PASS','FAIL')),note nvarchar(2000) NOT NULL,CONSTRAINT UQ_KpiCriterionAnswers UNIQUE(evaluationId,itemId));
IF OBJECT_ID(N'dbo.KpiTaskDrafts',N'U') IS NULL
CREATE TABLE dbo.KpiTaskDrafts(id varchar(64) NOT NULL PRIMARY KEY,evaluationId varchar(64) NOT NULL REFERENCES dbo.KpiEvaluations(id),assignmentId varchar(64) NOT NULL REFERENCES dbo.KpiAssignments(id),completedQty int NULL CHECK(completedQty>=0),
 qualityOk int NULL,qualityAbove int NULL,qualityRevise int NULL,progressOnTime int NULL,progressAhead int NULL,progressLate int NULL, note nvarchar(2000) NOT NULL,
 CONSTRAINT UQ_KpiTaskDrafts UNIQUE(evaluationId,assignmentId),
 CONSTRAINT CK_KpiTaskDrafts_Counts CHECK((qualityOk IS NULL OR qualityOk>=0) AND (qualityAbove IS NULL OR qualityAbove>=0) AND (qualityRevise IS NULL OR qualityRevise>=0) AND (progressOnTime IS NULL OR progressOnTime>=0) AND (progressAhead IS NULL OR progressAhead>=0) AND (progressLate IS NULL OR progressLate>=0))
);
IF OBJECT_ID(N'dbo.KpiAuditLogs',N'U') IS NULL
CREATE TABLE dbo.KpiAuditLogs(id varchar(64) NOT NULL PRIMARY KEY,actorId varchar(64) NULL,action varchar(64) NOT NULL,entityType varchar(50) NOT NULL,entityId varchar(64) NOT NULL,createdAt bigint NOT NULL);
COMMIT;
GO
