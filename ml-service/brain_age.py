import random

def calculate_brain_age(actual_age, prediction_class):
    """
    Calculate brain age based on AD stage and actual age
    
    Prediction classes:
    0: Non Demented - age ± 2 years
    1: Very Mild Demented - age + 3-5 years
    2: Mild Demented - age + 6-10 years
    3: Moderate Demented - age + 11-15 years
    """
    if prediction_class == 0:
        # Non Demented: age ± 2 years
        brain_age = actual_age + random.randint(-2, 2)
    elif prediction_class == 1:
        # Very Mild Demented: age + 3-5 years
        brain_age = actual_age + random.randint(3, 5)
    elif prediction_class == 2:
        # Mild Demented: age + 6-10 years
        brain_age = actual_age + random.randint(6, 10)
    elif prediction_class == 3:
        # Moderate Demented: age + 11-15 years
        brain_age = actual_age + random.randint(11, 15)
    else:
        # Default to actual age if unknown class
        brain_age = actual_age
    
    # Ensure brain age is at least the actual age
    brain_age = max(brain_age, actual_age)
    
    return brain_age




