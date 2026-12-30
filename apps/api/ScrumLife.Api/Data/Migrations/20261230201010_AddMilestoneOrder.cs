using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ScrumLife.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class AddMilestoneOrder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_milestones_project_id",
                table: "milestones");

            migrationBuilder.AddColumn<int>(
                name: "order",
                table: "milestones",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.Sql(
                """
                UPDATE milestones AS m
                SET "order" = numbered.position
                FROM (
                    SELECT id, row_number() OVER (PARTITION BY project_id ORDER BY created_at, id) AS position
                    FROM milestones
                ) AS numbered
                WHERE numbered.id = m.id;
                """);

            migrationBuilder.Sql("ALTER TABLE milestones ALTER COLUMN \"order\" DROP DEFAULT;");

            migrationBuilder.CreateIndex(
                name: "ix_milestones_project_id_order",
                table: "milestones",
                columns: new[] { "project_id", "order" },
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_milestones_project_id_order",
                table: "milestones");

            migrationBuilder.DropColumn(
                name: "order",
                table: "milestones");

            migrationBuilder.CreateIndex(
                name: "ix_milestones_project_id",
                table: "milestones",
                column: "project_id");
        }
    }
}
