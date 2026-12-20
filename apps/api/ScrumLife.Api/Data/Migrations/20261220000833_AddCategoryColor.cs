using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScrumLife.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddCategoryColor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "color",
                table: "categories",
                type: "character varying(7)",
                maxLength: 7,
                nullable: false,
                defaultValue: "#f87171");

            migrationBuilder.Sql(
                """
                UPDATE categories AS c
                SET color = (
                    ARRAY['#f87171', '#fb923c', '#fbbf24', '#a3e635', '#4ade80', '#34d399',
                          '#2dd4bf', '#38bdf8', '#60a5fa', '#818cf8', '#a78bfa', '#f472b6']
                )[numbered.position % 12 + 1]
                FROM (
                    SELECT id, row_number() OVER (PARTITION BY user_id ORDER BY created_at, id) - 1 AS position
                    FROM categories
                ) AS numbered
                WHERE numbered.id = c.id;
                """);

            migrationBuilder.Sql("ALTER TABLE categories ALTER COLUMN color DROP DEFAULT;");

            migrationBuilder.AddCheckConstraint(
                name: "ck_categories_color",
                table: "categories",
                sql: "color ~ '^#[0-9a-fA-F]{6}$'");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "ck_categories_color",
                table: "categories");

            migrationBuilder.DropColumn(
                name: "color",
                table: "categories");
        }
    }
}
