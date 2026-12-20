using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScrumLife.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPagePresets : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "page_presets",
                columns: table => new
                {
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    page = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    charts = table.Column<string>(type: "jsonb", nullable: false),
                    filters = table.Column<string>(type: "jsonb", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_by = table.Column<Guid>(type: "uuid", nullable: false),
                    updated_by = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_page_presets", x => new { x.user_id, x.page });
                    table.CheckConstraint("ck_page_presets_page", "page in ('stats', 'wallet')");
                    table.ForeignKey(
                        name: "fk_page_presets_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "page_presets");
        }
    }
}
