# RevenueCat MCP Server Setup Guide

This guide will help you set up the RevenueCat MCP (Model Context Protocol) server in Cursor.

## Prerequisites

1. **RevenueCat API v2 Secret Key**: You'll need to obtain this from your RevenueCat dashboard:
   - Go to [RevenueCat Dashboard](https://app.revenuecat.com)
   - Navigate to **Project Settings** → **API Keys**
   - Create a new **API v2 Secret Key** (starts with `sk_`)
   - Copy the key securely

## Setup Options

### Option 1: Cloud MCP Server (Recommended)

The cloud MCP server is hosted by RevenueCat and doesn't require local installation.

**Configuration Steps:**

1. **Get your RevenueCat API v2 Secret Key** from the dashboard (see Prerequisites above)

2. **Configure in Cursor:**
   - Open Cursor Settings (File → Preferences → Settings, or `Ctrl+,`)
   - Search for "MCP" or "Model Context Protocol"
   - Add the following MCP server configuration:

```json
{
  "mcpServers": {
    "revenuecat": {
      "url": "https://mcp.revenuecat.ai/mcp",
      "headers": {
        "Authorization": "Bearer YOUR_API_V2_SECRET_KEY_HERE"
      }
    }
  }
}
```

Replace `YOUR_API_V2_SECRET_KEY_HERE` with your actual RevenueCat API v2 secret key.

### Option 2: Local MCP Server

If you prefer to run the MCP server locally:

1. **Install the RevenueCat MCP package globally:**
   ```bash
   npm install -g revenuecat-mcp
   ```

2. **Create a `.env` file** in your project root (or in your home directory):
   ```
   REVENUECAT_SECRET_KEY=sk_your_secret_key_here
   RC_API_URL=https://api.revenuecat.com/v2
   LOG_LEVEL=info
   ```

3. **Configure in Cursor:**
   ```json
   {
     "mcpServers": {
       "revenuecat": {
         "command": "revenuecat-mcp"
       }
     }
   }
   ```

## Verification

After setup, you should be able to:
- Query RevenueCat projects, products, and subscriptions
- Manage RevenueCat configurations through the AI assistant
- Access RevenueCat data directly from Cursor

## Security Notes

⚠️ **Important Security Considerations:**

1. **Never commit your API keys to version control**
2. The `.env` file should be in `.gitignore` (already configured)
3. Use environment-specific keys (development vs production)
4. Rotate keys regularly for security

## Troubleshooting

### MCP Server Not Connecting

1. Verify your API v2 secret key is correct
2. Check that the key has the necessary permissions
3. Ensure your internet connection is active (for cloud server)
4. Check Cursor's MCP server logs for error messages

### Getting "Unauthorized" Errors

- Verify your API key is valid and not expired
- Ensure you're using an API v2 secret key (starts with `sk_`)
- Check that the key has read/write permissions as needed

## Additional Resources

- [RevenueCat MCP Documentation](https://www.revenuecat.com/docs/tools/mcp/overview)
- [RevenueCat API v2 Documentation](https://www.revenuecat.com/docs/api-v2)
- [Cursor MCP Documentation](https://docs.cursor.com/mcp)

## Your RevenueCat Project Info

Based on your configuration:
- **Project ID**: `eea6f328`
- **Project Name**: Smile Score
- **iOS App ID**: `app10e8a4fb6d`
- **Android App ID**: `app12f7efd1ea`

Use these when working with the MCP server to reference your specific project.

