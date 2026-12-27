using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScrumLife.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class RemovePageViewNameUniqueness : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_page_views_user_id_page_name",
                table: "page_views");

            migrationBuilder.CreateIndex(
                name: "ix_page_views_user_id_page",
                table: "page_views",
                columns: new[] { "user_id", "page" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_page_views_user_id_page",
                table: "page_views");

            migrationBuilder.CreateIndex(
                name: "ix_page_views_user_id_page_name",
                table: "page_views",
                columns: new[] { "user_id", "page", "name" },
                unique: true);
        }
    }
}
