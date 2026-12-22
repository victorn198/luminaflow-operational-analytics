using Microsoft.AnalysisServices.Tabular;

if (args.Length != 1)
{
    Console.Error.WriteLine("Usage: ValidateTmdl <SemanticModel/definition folder>");
    return 2;
}
try
{
    using var db = TmdlSerializer.DeserializeDatabaseFromFolder(Path.GetFullPath(args[0]));
    var model = db.Model ?? throw new InvalidDataException("No tabular model was deserialized.");
    if (model.Tables.Count == 0 || model.Tables.Any(table => table.Partitions.Count == 0))
        throw new InvalidDataException("No tables, or a table has no partition.");
    Console.WriteLine($"Microsoft TOM parsed {model.Tables.Count} tables, " +
        $"{model.Tables.Sum(t => t.Measures.Count)} measures and {model.Relationships.Count} relationships " +
        $"at compatibility {db.CompatibilityLevel}. No refresh or DAX evaluation was executed.");
    return 0;
}
catch (Exception ex)
{
    Console.Error.WriteLine($"TMDL could not be deserialized: {ex.Message}");
    return 1;
}
