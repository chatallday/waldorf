import re

with open(r'F:\Mike d drive\Mike Webs\Client Projects\Nina - Waldorf and Steiner Education App\github-files\src\data\contentRegistry.ts', 'r') as f:
    content = f.read()

# Find the commented costume section
start_marker = "  // Costume Suppliers - MIGRATED TO CLOTHING AND DRESS UP"
end_marker = "  // Instagram Recommendations Directory"

start_idx = content.index(start_marker)
end_idx = content.index(end_marker)

# Get the commented section
commented_section = content[start_idx:end_idx]

# Uncomment and fix categories
# Replace '// ' prefix and 'Costumes' category with 'Clothing and Dress Up'
uncommented = commented_section.replace("// { id:", "{ id:")
uncommented = uncommented.replace("// { id:", "{ id:")
uncommented = uncommented.replace("category: 'Costumes'", "category: 'Clothing and Dress Up'")
uncommented = uncommented.replace("category: 'Handwork'", "category: 'Clothing and Dress Up'")
# Fix label to title
uncommented = uncommented.replace("label: 'Sarah\\'s Silks", "title: 'Sarah\\'s Silks")
# Fix tags
uncommented = uncommented.replace("tags: ['Costumes', 'Natural Toys & Dolls']", "tags: ['Clothing and Dress Up', 'Costumes']")
uncommented = uncommented.replace("tags: ['Costumes', 'Community and makers']", "tags: ['Clothing and Dress Up', 'Community and makers']")

# Replace the section
new_content = content[:start_idx] + uncommented + content[end_idx:]

with open(r'F:\Mike d drive\Mike Webs\Client Projects\Nina - Waldorf and Steiner Education App\github-files\src\data\contentRegistry.ts', 'w') as f:
    f.write(new_content)

print("Done! Uncommented costume items.")
# Count how many were uncommented
count = uncommented.count("{ id:")
print(f"Uncommented {count} items.")