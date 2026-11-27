using System.Text.Json.Serialization;

namespace ScrumLife.Api.Budget;

[JsonConverter(typeof(JsonStringEnumConverter<CategoryType>))]
public enum CategoryType
{
    [JsonStringEnumMemberName("income")]
    Income,

    [JsonStringEnumMemberName("expense")]
    Expense,
}
