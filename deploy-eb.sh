#!/bin/bash

# Deploy to AWS Elastic Beanstalk
echo "🚀 Deploying socket server to AWS Elastic Beanstalk..."

# Check if EB CLI is installed
if ! command -v eb &> /dev/null; then
    echo "❌ EB CLI is not installed. Please install it first:"
    echo "   pip install awsebcli"
    exit 1
fi

# Initialize EB application if not already done
if [ ! -f ".elasticbeanstalk/config.yml" ]; then
    echo "📝 Initializing Elastic Beanstalk application..."
    eb init --platform node.js --region us-east-1
fi

# Create environment if it doesn't exist
echo "🌍 Creating/updating Elastic Beanstalk environment..."
eb create --single-instance --instance-type t3.micro

# Deploy the application
echo "📦 Deploying application..."
eb deploy

echo "✅ Deployment complete!"
echo "🔗 Your socket server is now running on AWS Elastic Beanstalk"
echo "📊 Check status with: eb status"
echo "📋 View logs with: eb logs"
