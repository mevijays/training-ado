-- Runs after every deployment, so it must be safe to repeat.
IF NOT EXISTS (SELECT 1 FROM [dbo].[Orders])
    INSERT INTO [dbo].[Orders] ([Email], [Total]) VALUES (N'demo@example.com', 10.00);
