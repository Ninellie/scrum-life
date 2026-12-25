using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScrumLife.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddPageViews : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "active_view_id",
                table: "page_presets",
                type: "uuid",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "page_views",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "uuid", nullable: false),
                    user_id = table.Column<Guid>(type: "uuid", nullable: false),
                    page = table.Column<string>(type: "character varying(16)", maxLength: 16, nullable: false),
                    name = table.Column<string>(type: "character varying(64)", maxLength: 64, nullable: false),
                    charts = table.Column<string>(type: "jsonb", nullable: false),
                    filters = table.Column<string>(type: "jsonb", nullable: false),
                    created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    updated_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                    created_by = table.Column<Guid>(type: "uuid", nullable: false),
                    updated_by = table.Column<Guid>(type: "uuid", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("pk_page_views", x => x.id);
                    table.CheckConstraint("ck_page_views_page", "page in ('stats', 'wallet')");
                    table.ForeignKey(
                        name: "fk_page_views_users_user_id",
                        column: x => x.user_id,
                        principalTable: "users",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "ix_page_views_user_id_page_name",
                table: "page_views",
                columns: new[] { "user_id", "page", "name" },
                unique: true);

            migrationBuilder.Sql(
                """
                INSERT INTO page_views (id, user_id, page, name, charts, filters, created_at, updated_at, created_by, updated_by)
                SELECT gen_random_uuid(), user_id, page, 'Основной', charts, filters, created_at, updated_at, created_by, updated_by
                FROM page_presets;
                """);

            migrationBuilder.Sql(
                """
                UPDATE page_presets AS p
                SET active_view_id = v.id
                FROM page_views AS v
                WHERE v.user_id = p.user_id AND v.page = p.page AND v.name = 'Основной';
                """);

            migrationBuilder.DropColumn(
                name: "charts",
                table: "page_presets");

            migrationBuilder.DropColumn(
                name: "filters",
                table: "page_presets");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "charts",
                table: "page_presets",
                type: "jsonb",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "filters",
                table: "page_presets",
                type: "jsonb",
                nullable: false,
                defaultValue: "{}");

            migrationBuilder.Sql(
                """
                UPDATE page_presets AS p
                SET charts = v.charts, filters = v.filters
                FROM page_views AS v
                WHERE v.id = p.active_view_id;
                """);

            migrationBuilder.DropTable(
                name: "page_views");

            migrationBuilder.DropColumn(
                name: "active_view_id",
                table: "page_presets");
        }
    }
}
