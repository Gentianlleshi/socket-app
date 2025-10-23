# AWS Elastic Beanstalk Deployment Guide

## Prerequisites

1. **AWS Account**: Make sure you have an AWS account with appropriate permissions
2. **AWS CLI**: Install and configure AWS CLI
3. **EB CLI**: Install Elastic Beanstalk CLI

## Installation Steps

### 1. Install AWS CLI
```bash
# Windows (using pip)
pip install awscli

# Or download from: https://aws.amazon.com/cli/
```

### 2. Install EB CLI
```bash
pip install awsebcli
```

### 3. Configure AWS Credentials
```bash
aws configure
```
Enter your:
- AWS Access Key ID
- AWS Secret Access Key
- Default region (e.g., us-east-1)
- Default output format (json)

## Deployment Options

### Option 1: Using the Deployment Script (Recommended)
```bash
npm run deploy:eb
```

### Option 2: Manual Deployment
```bash
# Initialize EB application (first time only)
eb init --platform node.js --region us-east-1

# Create environment
eb create --single-instance --instance-type t3.micro

# Deploy
eb deploy
```

### Option 3: Using AWS Console
1. Go to AWS Elastic Beanstalk Console
2. Click "Create Application"
3. Choose "Web server environment"
4. Platform: Node.js
5. Upload your application as a ZIP file

## Environment Configuration

The application is configured with:
- **Platform**: Node.js 18.20.4
- **Port**: 8080 (for production)
- **Instance Type**: t3.micro (free tier eligible)
- **Load Balancer**: Single instance setup

## Important Files Created

- `.ebextensions/01_nodejs.config` - Node.js configuration
- `.ebextensions/02_nginx.config` - Nginx proxy configuration
- `.ebignore` - Files to exclude from deployment
- `deploy-eb.sh` - Deployment script

## Post-Deployment

### Check Application Status
```bash
eb status
```

### View Logs
```bash
eb logs
```

### Open Application in Browser
```bash
eb open
```

### Update Environment Variables
```bash
eb setenv NEXTAUTH_URL=https://your-new-domain.com
```

## Troubleshooting

### Common Issues

1. **Port Configuration**: Make sure your app listens on port 8080 in production
2. **CORS Issues**: Update CORS origins in server.js
3. **Environment Variables**: Set them through EB CLI or console

### Useful Commands

```bash
# Check health
eb health

# View environment info
eb status

# SSH into instance
eb ssh

# Terminate environment
eb terminate
```

## Security Considerations

1. **HTTPS**: Elastic Beanstalk provides HTTPS by default
2. **Environment Variables**: Use EB environment variables for sensitive data
3. **CORS**: Configure CORS origins properly
4. **Firewall**: EB handles security groups automatically

## Cost Optimization

- Use t3.micro instance (free tier eligible)
- Single instance setup for development
- Consider t3.small for production with higher traffic

## Monitoring

- Use CloudWatch for monitoring
- Set up health checks
- Monitor logs for errors
- Set up alerts for critical issues
