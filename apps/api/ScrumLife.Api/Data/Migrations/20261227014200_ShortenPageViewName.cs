using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScrumLife.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class ShortenPageViewName : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(
                """
                UPDATE page_views
                SET name = left(name, 32)
                WHERE char_length(name) > 32;
                """);

            migrationBuilder.AlterColumn<string>(
                name: "name",
                table: "page_views",
                type: "character varying(32)",
                maxLength: 32,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(64)",
                oldMaxLength: 64);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AlterColumn<string>(
                name: "name",
                table: "page_views",
                type: "character varying(64)",
                maxLength: 64,
                nullable: false,
                oldClrType: typeof(string),
                oldType: "character varying(32)",
                oldMaxLength: 32);
        }
    }
}
