-- Seed routine templates

INSERT INTO public.routine_templates (name, type, description, tasks) VALUES
(
    'Basic Hygiene Routine',
    'basic_hygiene',
    'A comprehensive daily oral hygiene routine to maintain healthy teeth and gums.',
    '[
        {"name": "Morning Brushing", "frequency": "daily", "time": "morning", "optional": false},
        {"name": "Evening Brushing", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Flossing", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Mouthwash", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Tongue Cleaning", "frequency": "daily", "time": "evening", "optional": false}
    ]'::jsonb
),
(
    'Whitening Focused Routine',
    'whitening_focused',
    'Designed to help brighten your smile and reduce surface stains.',
    '[
        {"name": "Morning Brushing", "frequency": "daily", "time": "morning", "optional": false},
        {"name": "Evening Brushing", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Flossing", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Mouthwash", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Tongue Cleaning", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Whitening Strips", "frequency": "weekly", "days": ["monday", "wednesday", "friday"], "optional": true}
    ]'::jsonb
),
(
    'Anti Sensitivity Routine',
    'anti_sensitivity',
    'Gentle care for sensitive teeth and gums, focusing on comfort and protection.',
    '[
        {"name": "Morning Brushing (Soft)", "frequency": "daily", "time": "morning", "optional": false},
        {"name": "Evening Brushing (Soft)", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Gentle Flossing", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Sensitivity Mouthwash", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Tongue Cleaning", "frequency": "daily", "time": "evening", "optional": false}
    ]'::jsonb
),
(
    'Braces/Aligners Friendly Routine',
    'braces_friendly',
    'Specialized care for those with braces, aligners, or other orthodontic appliances.',
    '[
        {"name": "Morning Brushing", "frequency": "daily", "time": "morning", "optional": false},
        {"name": "Evening Brushing", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "After Meals Brushing", "frequency": "daily", "time": "after_meals", "optional": true},
        {"name": "Flossing (Threader)", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Water Flosser", "frequency": "daily", "time": "evening", "optional": true},
        {"name": "Mouthwash", "frequency": "daily", "time": "evening", "optional": false},
        {"name": "Tongue Cleaning", "frequency": "daily", "time": "evening", "optional": false}
    ]'::jsonb
)
ON CONFLICT (name) DO NOTHING;

