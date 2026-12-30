CREATE TABLE [dbo].[Orders]
(
    [Id]    INT            NOT NULL IDENTITY (1, 1),
    [Email] NVARCHAR (200) NOT NULL,
    [Total] DECIMAL (10, 2) NOT NULL,
    CONSTRAINT [PK_Orders] PRIMARY KEY CLUSTERED ([Id]),
    CONSTRAINT [CK_Orders_Total] CHECK ([Total] >= 0)
);
