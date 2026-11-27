FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY ScrumLife.Api/ScrumLife.Api.csproj ScrumLife.Api/
RUN dotnet restore ScrumLife.Api/ScrumLife.Api.csproj

COPY ScrumLife.Api/ ScrumLife.Api/
RUN dotnet publish ScrumLife.Api/ScrumLife.Api.csproj -c Release -o /app --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app .

EXPOSE 8080
ENTRYPOINT ["dotnet", "ScrumLife.Api.dll"]
