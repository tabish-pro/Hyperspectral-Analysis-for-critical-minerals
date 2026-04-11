"""
Script to run the Hyperspectral Mineral Exploration Web Application
Run this script to start the web server
"""

from app import app
import os

if __name__ == '__main__':
    print("="*60)
    print("Starting Hyperspectral Mineral Exploration Web Application")
    print("="*60)
    print("\nThe application will be available at: http://localhost:5000")
    print("\nPress Ctrl+C to stop the server")
    print("="*60)
    print("\nStarting server...\n")
    
    # Run the Flask application
    app.run(debug=True, host='0.0.0.0', port=5000)
